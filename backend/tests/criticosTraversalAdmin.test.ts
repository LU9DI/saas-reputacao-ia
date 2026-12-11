/**
 * Regressão Tema A (segunda passada da auditoria):
 * 1. Traversal PayPal/MP — ID malicioso nunca vira outro endpoint do gateway.
 * 2. Privesc admin — sem fallback público; registro admin + ADMIN_EMAIL;
 *    e-mail admin reservado em trial/lead/cadastro.
 * 3. MFA bypass — login de empresa não emite sessão admin com MFA ativo.
 * Fixtures sintéticas, fetch/DB fake, sem rede.
 */
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import { capturePayPalOrder, getPayPalOrderSummary } from '../lib/paypal.js';
import { getPayment, getPreapproval } from '../lib/mercadopago.js';
import { GatewayIdError } from '../lib/gatewayId.js';
import {
  isAdminRecord,
  isReservedAdminEmail,
} from '../lib/adminIdentity.js';
import { loginEmpresa } from '../services/authService.js';
import { ativarTrial } from '../services/trialService.js';
import { createLead } from '../services/leadService.js';
import { createUsuarioForEmpresa } from '../passwordResetRoutes.js';
import { verifyAccessToken } from '../lib/auth.js';

const ENV_KEYS = [
  'ADMIN_EMAIL',
  'PAYPAL_CLIENT_ID',
  'PAYPAL_CLIENT_SECRET',
  'PAYPAL_MODE',
  'MP_ACCESS_TOKEN',
  'JWT_SECRET',
] as const;
const savedEnv: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let fetchCalls: string[] = [];

beforeEach(() => {
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  process.env.JWT_SECRET = 'test-secret-sintetico-com-mais-de-32-caracteres';
  fetchCalls = [];
  globalThis.fetch = (async (url: any) => {
    fetchCalls.push(String(url));
    throw new Error('fetch não deveria ser chamado');
  }) as any;
});

afterEach(() => {
  for (const k of ENV_KEYS) {
    if (savedEnv[k] === undefined) delete process.env[k];
    else process.env[k] = savedEnv[k];
  }
  globalThis.fetch = realFetch;
});

const MALICIOUS = [
  '../../payments/captures/CAP123456/refund?x=',
  '..%2f..%2fpayments%2fcaptures%2fCAP123456%2frefund',
  'ABC123/../../payments/captures/CAP123456/refund',
  'ABC123?foo=bar',
  'ABC123#fragmento',
  'ABC 123',
  '',
  'a'.repeat(200),
];

describe('1. Traversal PayPal/MP', () => {
  it('capture-order malicioso é rejeitado antes de chamar o gateway (não vira refund)', async () => {
    process.env.PAYPAL_CLIENT_ID = 'client-sintetico';
    process.env.PAYPAL_CLIENT_SECRET = 'secret-sintetico';
    for (const payload of MALICIOUS) {
      await assert.rejects(
        capturePayPalOrder(payload),
        (e: any) => e instanceof GatewayIdError && e.status === 400,
        `payload deveria ser rejeitado: ${payload}`
      );
      await assert.rejects(getPayPalOrderSummary(payload), GatewayIdError);
    }
    assert.equal(fetchCalls.length, 0, 'nenhuma chamada ao gateway');
  });

  it('capture válido chama exatamente /v2/checkout/orders/<id>/capture', async () => {
    process.env.PAYPAL_CLIENT_ID = 'client-sintetico';
    process.env.PAYPAL_CLIENT_SECRET = 'secret-sintetico';
    process.env.PAYPAL_MODE = 'sandbox';
    globalThis.fetch = (async (url: any) => {
      fetchCalls.push(String(url));
      if (String(url).includes('/v1/oauth2/token')) {
        return { ok: true, json: async () => ({ access_token: 'tok-sintetico' }) };
      }
      return {
        ok: true,
        json: async () => ({
          id: 'ORDER1234567890AB',
          status: 'COMPLETED',
          purchase_units: [
            {
              custom_id: 'emp-1|inicial',
              payments: {
                captures: [
                  { id: 'CAP1234567890ABCD', status: 'COMPLETED', amount: { value: '69.90', currency_code: 'BRL' } },
                ],
              },
            },
          ],
        }),
      };
    }) as any;
    const cap = await capturePayPalOrder('ORDER1234567890AB');
    assert.equal(cap.status, 'COMPLETED');
    assert.ok(
      fetchCalls.some((u) =>
        u.endsWith('/v2/checkout/orders/ORDER1234567890AB/capture')
      )
    );
    assert.ok(!fetchCalls.some((u) => u.includes('refund')));
  });

  it('MP: payment/preapproval maliciosos rejeitados antes do gateway', async () => {
    process.env.MP_ACCESS_TOKEN = 'TEST-token-sintetico';
    for (const payload of MALICIOUS) {
      await assert.rejects(getPayment(payload), GatewayIdError);
      await assert.rejects(getPreapproval(payload), GatewayIdError);
    }
    await assert.rejects(getPayment('123456/../../preapproval/abc'), GatewayIdError);
    assert.equal(fetchCalls.length, 0);
  });

  it('MP: IDs válidos chamam os caminhos exatos', async () => {
    process.env.MP_ACCESS_TOKEN = 'TEST-token-sintetico';
    globalThis.fetch = (async (url: any) => {
      fetchCalls.push(String(url));
      return { ok: true, json: async () => ({ id: 123456789, status: 'approved' }) };
    }) as any;
    await getPayment('123456789');
    await getPreapproval('2c938084726fca480172750000000000');
    assert.deepEqual(fetchCalls, [
      'https://api.mercadopago.com/v1/payments/123456789',
      'https://api.mercadopago.com/preapproval/2c938084726fca480172750000000000',
    ]);
  });
});

describe('2. Privesc admin fail-closed', () => {
  it('sem ADMIN_EMAIL não há fallback público, nem para o registro admin', () => {
    delete process.env.ADMIN_EMAIL;
    assert.equal(
      isAdminRecord({ empresa_id: 'admin', email: 'admin@seusaas.com' }),
      false
    );
    assert.equal(
      isAdminRecord({ empresa_id: 'emp-1', email: 'admin@seusaas.com' }),
      false
    );
  });

  it('com ADMIN_EMAIL, só o registro semeado é admin (squatter não)', () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    assert.equal(
      isAdminRecord({ empresa_id: 'admin', email: 'Dono@Exemplo.com' }),
      true
    );
    assert.equal(
      isAdminRecord({ empresa_id: 'emp-1', email: 'dono@exemplo.com' }),
      false
    );
    assert.equal(
      isAdminRecord({ empresa_id: 'admin', email: 'outro@exemplo.com' }),
      false
    );
  });

  it('e-mail admin (configurado e legado público) é reservado', () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    assert.equal(isReservedAdminEmail('dono@exemplo.com'), true);
    assert.equal(isReservedAdminEmail('ADMIN@seusaas.com'), true);
    assert.equal(isReservedAdminEmail('cliente@exemplo.com'), false);
    delete process.env.ADMIN_EMAIL;
    assert.equal(isReservedAdminEmail('admin@seusaas.com'), true);
  });

  it('trial com e-mail admin é recusado antes de tocar no banco', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db: any = {
      async get() { throw new Error('db não deveria ser chamado'); },
      async run() { throw new Error('db não deveria ser chamado'); },
      async exec() { throw new Error('db não deveria ser chamado'); },
      async all() { throw new Error('db não deveria ser chamado'); },
    };
    for (const email of ['dono@exemplo.com', 'admin@seusaas.com']) {
      await assert.rejects(
        ativarTrial(
          { nome_empresa: 'Empresa Teste', email, senha: 'SenhaForte123!', signup_ip: '203.0.113.10' },
          db
        ),
        /já utilizou o período de testes/
      );
    }
  });

  it('lead com e-mail admin é recusado antes de gravar lead/trial', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db: any = {
      async get() { throw new Error('db não deveria ser chamado'); },
      async run() { throw new Error('db não deveria ser chamado'); },
      async exec() { throw new Error('db não deveria ser chamado'); },
      async all() { throw new Error('db não deveria ser chamado'); },
    };
    await assert.rejects(
      createLead(
        {
          nome_empresa: 'Empresa Teste',
          email: 'admin@seusaas.com',
          senha: 'SenhaForte123!',
          consent: true,
          signup_ip: '203.0.113.10',
        },
        db
      ),
      /já utilizou o período de testes/
    );
  });

  it('cadastro central recusa e-mail admin sem inserir usuário', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const runs: string[] = [];
    const db: any = {
      async all() { return [{ name: 'email' }]; },
      async exec() {},
      async get() { return null; },
      async run(sql: string) { runs.push(sql); return {}; },
    };
    await assert.rejects(
      createUsuarioForEmpresa(db, {
        empresaId: 'emp-1',
        identificador: 'em123',
        nome: 'Teste',
        email: 'dono@exemplo.com',
        senha: 'SenhaForte123!',
      }),
      /já está em uso/
    );
    assert.ok(!runs.some((s) => s.includes('INSERT INTO usuarios')));
  });
});

describe('3. MFA bypass no login de empresa', () => {
  async function fakeLoginDb(usuario: any) {
    const hash = await bcrypt.hash('SenhaForte123!', 4);
    const user = { senha_hash: hash, nome_funcionario: 'Teste', ...usuario };
    const db: any = {
      async exec() {},
      async all() { return []; },
      async run() { return {}; },
      async get(sql: string) {
        if (sql.includes('FROM usuarios')) return user;
        if (sql.includes('FROM empresas')) {
          return { status: 'ativo', expira_em: new Date(Date.now() + 86400000).toISOString() };
        }
        return null;
      },
    };
    return db;
  }
  function fakeRes() {
    const cookies: string[] = [];
    return {
      cookies,
      res: { cookie(name: string) { cookies.push(name); } } as any,
    };
  }

  it('admin com MFA ativo não recebe sessão pelo login de empresa', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db = await fakeLoginDb({
      id: 'u-admin', empresa_id: 'admin', email: 'dono@exemplo.com', mfa_enabled: 1,
    });
    const { res, cookies } = fakeRes();
    await assert.rejects(
      loginEmpresa({ email: 'dono@exemplo.com', senha: 'SenhaForte123!' }, res, db),
      (e: any) => e.status === 403 && e.code === 'ADMIN_LOGIN_REQUIRED'
    );
    assert.equal(cookies.length, 0, 'nenhum cookie de sessão emitido');
  });

  it('admin legítimo sem MFA continua entrando (role admin)', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db = await fakeLoginDb({
      id: 'u-admin', empresa_id: 'admin', email: 'dono@exemplo.com', mfa_enabled: 0,
    });
    const { res } = fakeRes();
    const result = await loginEmpresa(
      { email: 'dono@exemplo.com', senha: 'SenhaForte123!' }, res, db
    );
    assert.equal(verifyAccessToken(result.token).role, 'admin');
  });

  it('sem ADMIN_EMAIL, registro admin não entra pelo login de empresa', async () => {
    delete process.env.ADMIN_EMAIL;
    const db = await fakeLoginDb({
      id: 'u-admin', empresa_id: 'admin', email: 'admin@seusaas.com', mfa_enabled: 0,
    });
    const { res, cookies } = fakeRes();
    await assert.rejects(
      loginEmpresa({ email: 'admin@seusaas.com', senha: 'SenhaForte123!' }, res, db),
      (e: any) => e.code === 'ADMIN_LOGIN_REQUIRED'
    );
    assert.equal(cookies.length, 0);
  });

  it('role admin gravada em conta comum não eleva privilégio', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db = await fakeLoginDb({
      id: 'u-1', empresa_id: 'emp-1', email: 'cliente@exemplo.com',
      role: 'admin', mfa_enabled: 0,
    });
    const { res, cookies } = fakeRes();
    await assert.rejects(
      loginEmpresa({ email: 'cliente@exemplo.com', senha: 'SenhaForte123!' }, res, db),
      (e: any) => e.code === 'ADMIN_LOGIN_REQUIRED'
    );
    assert.equal(cookies.length, 0);
  });

  it('usuário comum segue entrando com role empresa', async () => {
    process.env.ADMIN_EMAIL = 'dono@exemplo.com';
    const db = await fakeLoginDb({
      id: 'u-2', empresa_id: 'emp-1', email: 'cliente@exemplo.com', mfa_enabled: 0,
    });
    const { res } = fakeRes();
    const result = await loginEmpresa(
      { email: 'cliente@exemplo.com', senha: 'SenhaForte123!' }, res, db
    );
    assert.equal(verifyAccessToken(result.token).role, 'empresa');
  });
});
