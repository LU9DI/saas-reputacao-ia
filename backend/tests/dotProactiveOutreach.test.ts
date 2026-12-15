import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  scheduleProactiveOutreach, processDueProactiveOutreach, buildProactiveCopy,
} from '../services/dotProactiveOutreach.js';
import type { WaDb } from '../services/whatsappOfficial.js';

function fakeDb(): WaDb & { tables: Map<string, any[]> } {
  const tables = new Map<string, any[]>();
  const rows = (t: string) => { if (!tables.has(t)) tables.set(t, []); return tables.get(t)!; };
  const match = (sql: string, params: any[]) => (r: any) => {
    const m = sql.match(/WHERE (.+)$/is); if (!m) return true;
    const where = m[1].replace(/\s+(ORDER\s+BY|LIMIT|GROUP\s+BY)\b.*$/is, '');
    let pi = 0;
    return where.split(/\s+AND\s+/i).every((c) => {
      const mm = c.trim().match(/^(\w+)\s*(<=|>=|<|>|=)\s*(\?|'[^']*'|-?\d+(?:\.\d+)?)$/);
      if (!mm) return true;
      const v = mm[3] === '?' ? params[pi++] : mm[3].replace(/^'|'$/g, '');
      if (r[mm[1]] === null || r[mm[1]] === undefined) return false;
      if (mm[2] === '<=') return String(r[mm[1]]) <= String(v);
      if (mm[2] === '>=') return String(r[mm[1]]) >= String(v);
      if (mm[2] === '<') return String(r[mm[1]]) < String(v);
      if (mm[2] === '>') return String(r[mm[1]]) > String(v);
      return String(r[mm[1]]) === String(v);
    });
  };
  return {
    tables,
    async exec(sql) { const m = sql.match(/CREATE TABLE IF NOT EXISTS (\w+)/i); if (m) rows(m[1]); },
    async run(sql, params = []) {
      const ins = sql.match(/INSERT(?:\s+OR\s+\w+)?\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/is);
      if (ins) {
        const cols = ins[2].split(',').map((c) => c.trim());
        const vals = ins[3].split(',').map((c) => c.trim());
        let pi = 0; const row: any = {};
        cols.forEach((c, i) => { row[c] = vals[i] === '?' ? params[pi++] : vals[i].replace(/^'|'$/g, ''); });
        rows(ins[1]).push(row); return { changes: 1 };
      }
      const upd = sql.match(/UPDATE (\w+) SET (.+?) WHERE/is);
      if (upd) {
        let changes = 0;
        for (const r of rows(upd[1])) if (match(sql, params.slice((upd[2].match(/\?/g) || []).length))(r)) {
          let pi = 0;
          for (const set of upd[2].split(',').map((c) => c.trim())) {
            const [col, val] = set.split('=').map((x) => x.trim());
            r[col] = val === '?' ? params[pi++] : val.replace(/^'|'$/g, '');
          }
          changes++;
        }
        return { changes };
      }
      throw new Error(`fakeDb: SQL não suportado: ${sql}`);
    },
    async get(sql, params = []) { const t = sql.match(/FROM (\w+)/i)![1]; return rows(t).find(match(sql, params)); },
    async all(sql, params = []) { const t = sql.match(/FROM (\w+)/i)![1]; return rows(t).filter(match(sql, params)); },
  };
}

const ENV_ON = { FILTRA_DOT_PROACTIVE_ENABLED: '1', WHATSAPP_PROACTIVE_TEMPLATE: 'filtra_retorno_utility' } as NodeJS.ProcessEnv;
const T0 = Date.parse('2026-12-15T15:00:00.000Z'); // 12h Sao Paulo
let db: ReturnType<typeof fakeDb>;
let sends: any[];
const sendOk = async (input: any) => { sends.push(input); return { ok: true, waMessageId: 'wamid.out', mode: 'template', level: 2 }; };

beforeEach(() => {
  db = fakeDb(); sends = [];
  // Consentimento explicito gravado na review (checkbox do formulario).
  db.tables.set('reviews', [{ id: 42, proactive_consent: 1, treated_at: null }]);
});

const schedule = (over: any = {}, env: any = ENV_ON) => scheduleProactiveOutreach({
  reviewId: 42, empresaId: 'emp1', customerPhone: '5511888887777', rating: 2,
  reviewCreatedAt: new Date(T0).toISOString(), consent: true, ...over,
}, db, env);

describe('dot proactive outreach 24h', () => {
  it('gate desligado por padrão não agenda', async () => {
    const r = await schedule({}, {} as NodeJS.ProcessEnv);
    assert.equal(r.ok, false);
    assert.equal((db.tables.get('whatsapp_proactive_outreach') || []).length, 0);
  });

  it('sem consentimento não agenda; nota alta não agenda', async () => {
    assert.equal((await schedule({ consent: false })).ok, false);
    assert.equal((await schedule({ rating: 5 })).ok, false);
  });

  it('não dispara antes de 24h', async () => {
    await schedule();
    const res = await processDueProactiveOutreach(T0 + 23 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(res.length, 0);
    assert.equal(sends.length, 0);
  });

  it('dispara uma única vez após 24h sem contato', async () => {
    await schedule();
    const r1 = await processDueProactiveOutreach(T0 + 25 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(r1[0].status, 'sent');
    assert.equal(sends.length, 1);
    assert.equal(sends[0].templateName, 'filtra_retorno_utility');
    const r2 = await processDueProactiveOutreach(T0 + 26 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(r2.length, 0);
    assert.equal(sends.length, 1);
  });

  it('cliente contatou antes: não dispara', async () => {
    await schedule();
    db.tables.set('whatsapp_pendencias', [{
      id: 'p1', empresa_id: 'emp1', customer_phone: '5511888887777',
      last_inbound_at: new Date(T0 + 3600e3).toISOString(), opt_out: 0, human_requested: 0,
    }]);
    const res = await processDueProactiveOutreach(T0 + 25 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(res[0].status, 'replied');
    assert.equal(sends.length, 0);
  });

  it('opt-out não dispara', async () => {
    await schedule();
    db.tables.set('whatsapp_pendencias', [{
      id: 'p1', empresa_id: 'emp1', customer_phone: '5511888887777',
      last_inbound_at: null, opt_out: 1, human_requested: 0,
    }]);
    const res = await processDueProactiveOutreach(T0 + 25 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(res[0].status, 'cancelled');
    assert.equal(sends.length, 0);
  });

  it('sem consentimento gravado na review não dispara', async () => {
    await schedule();
    db.tables.set('reviews', [{ id: 42, proactive_consent: 0, treated_at: null }]);
    const res = await processDueProactiveOutreach(T0 + 25 * 3600e3, db, ENV_ON, sendOk as any);
    assert.equal(res[0].status, 'cancelled');
    assert.equal(res[0].reason, 'no_explicit_consent');
    assert.equal(sends.length, 0);
  });

  it('template ausente falha fechado (escalated, sem envio)', async () => {
    await schedule();
    const env = { FILTRA_DOT_PROACTIVE_ENABLED: '1' } as NodeJS.ProcessEnv;
    const res = await processDueProactiveOutreach(T0 + 25 * 3600e3, db, env, sendOk as any);
    assert.equal(res[0].status, 'escalated');
    assert.equal(res[0].reason, 'template_not_configured');
    assert.equal(sends.length, 0);
  });

  it('agendamento idempotente por review', async () => {
    await schedule();
    const again = await schedule();
    assert.equal((again as any).duplicate, true);
    assert.equal(db.tables.get('whatsapp_proactive_outreach')!.length, 1);
  });

  it('copy natural, sem mencionar nota nem Google', () => {
    for (let seed = 0; seed < 3; seed++) {
      const copy = buildProactiveCopy({ nomeEmpresa: 'Loja X', nomeCliente: 'Ana', seed });
      assert.match(copy, /Loja X/);
      assert.doesNotMatch(copy, /nota|Google|avalia/i);
      assert.match(copy, /pessoa|equipe/);
    }
  });
});
