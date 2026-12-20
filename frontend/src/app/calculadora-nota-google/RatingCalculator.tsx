"use client";

import { useMemo, useState } from 'react';
import { trackEvent } from '../lib/analytics';

function numeric(value: string, min: number, max: number, integer = false) {
  if (!value.trim()) return Number.NaN;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max || (integer && !Number.isInteger(parsed))) {
    return Number.NaN;
  }
  return parsed;
}

export function RatingCalculator() {
  const [currentRating, setCurrentRating] = useState('4.2');
  const [reviewCount, setReviewCount] = useState('100');
  const [targetRating, setTargetRating] = useState('4.7');
  const [futureAverage, setFutureAverage] = useState('5');

  const result = useMemo(() => {
    const current = numeric(currentRating, 1, 5);
    const count = numeric(reviewCount, 1, 100000000, true);
    const target = numeric(targetRating, 1, 5);
    const expected = numeric(futureAverage, 1, 5);
    if (![current, count, target, expected].every(Number.isFinite)) return { kind: 'invalid', count: null, current, currentCount: count, target, expected };
    if (target <= current) return { kind: 'already', count: 0, current, currentCount: count, target, expected };
    if (expected <= target) return { kind: 'impossible', count: null, current, currentCount: count, target, expected };
    const needed = Math.max(0, Math.ceil((count * (target - current)) / (expected - target)));
    return { kind: 'estimate', count: needed, current, currentCount: count, target, expected };
  }, [currentRating, reviewCount, targetRating, futureAverage]);

  const [copied, setCopied] = useState(false);
  const shareText = result.kind === 'estimate'
    ? `Calculadora de nota do Google: com nota ${currentRating} em ${reviewCount} avaliações, seriam necessárias cerca de ${result.count} novas avaliações com média ${futureAverage} para atingir ${targetRating} (estimativa matemática). https://filtraai.com/calculadora-nota-google`
    : '';
  async function copyResult() {
    try { await navigator.clipboard.writeText(shareText); setCopied(true); trackEvent('tool_use', { tool: 'rating_calculator', action: 'copy_result' }); } catch { setCopied(false); }
  }
  const number = (value: number) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value);
  const fieldClass = 'mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20';
  const labelClass = 'block text-sm font-medium text-zinc-200';

  return (
    <section className="rounded-2xl border border-zinc-700 bg-zinc-900/70 p-5 sm:p-6" aria-labelledby="calculadora-title">
      <h2 id="calculadora-title" className="text-xl font-semibold text-zinc-50">Calcule sua meta de avaliações</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-400">
        Informe a nota atual, o total de avaliações e a nota que deseja alcançar. O cálculo considera uma média para as próximas avaliações.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="current-rating">Nota atual (1 a 5)</label>
          <input id="current-rating" className={fieldClass} type="number" min="1" max="5" step="0.1" inputMode="decimal" value={currentRating} onChange={(event) => setCurrentRating(event.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="review-count">Total de avaliações atuais</label>
          <input id="review-count" className={fieldClass} type="number" min="1" max="100000000" step="1" inputMode="numeric" value={reviewCount} onChange={(event) => setReviewCount(event.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="target-rating">Nota desejada (1 a 5)</label>
          <input id="target-rating" className={fieldClass} type="number" min="1" max="5" step="0.1" inputMode="decimal" value={targetRating} onChange={(event) => setTargetRating(event.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="future-average">Média esperada das novas avaliações</label>
          <input id="future-average" className={fieldClass} type="number" min="1" max="5" step="0.1" inputMode="decimal" value={futureAverage} onChange={(event) => setFutureAverage(event.target.value)} />
        </div>
      </div>
      <div className="mt-5 rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-5" aria-live="polite">
        {result.kind === 'invalid' ? (
          <>
            <p className="text-sm font-medium text-amber-200">Confira os valores informados</p>
            <p className="mt-1 text-lg font-semibold text-white">Use nota entre 1 e 5 e um total de avaliações inteiro maior que zero.</p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">A calculadora só apresenta um resultado quando todos os campos estão dentro dos limites permitidos.</p>
          </>
        ) : result.kind === 'already' ? (
          <>
            <p className="text-sm font-medium text-indigo-200">Sua nota informada já alcança a meta</p>
            <p className="mt-1 text-2xl font-bold text-white">0 avaliações adicionais para a meta matemática</p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">Continue solicitando feedback de forma neutra e acompanhe a experiência dos clientes; a nota pode variar com novas avaliações.</p>
          </>
        ) : result.kind === 'impossible' ? (
          <>
            <p className="text-sm font-medium text-amber-200">Meta incompatível com a média informada</p>
            <p className="mt-1 text-lg font-semibold text-white">A média das novas avaliações precisa ser maior que {number(result.target)}</p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">Com a média esperada atual, a nota acumulada não alcançará a meta matemática. Ajuste a meta ou a média esperada para simular outro cenário.</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-indigo-200">Estimativa de avaliações adicionais</p>
            <p className="mt-1 text-4xl font-bold tracking-tight text-white">{number(result.count ?? 0)}</p>
            <p className="mt-2 text-sm leading-6 text-zinc-300">
              Com nota atual de {number(result.current)}, {number(result.currentCount ?? 0)} avaliações e média {number(result.expected)} nas novas avaliações, seriam necessárias aproximadamente {number(result.count ?? 0)} avaliações para atingir {number(result.target)} pela fórmula de média.
            </p>
          </>
        )}
      </div>
      {result.kind === 'estimate' ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" onClick={copyResult} className="inline-flex rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-100 hover:bg-zinc-900">
            {copied ? 'Resultado copiado' : 'Copiar resultado para compartilhar'}
          </button>
          <span className="text-xs text-zinc-500">Cole no WhatsApp, e-mail ou relatório da equipe.</span>
        </div>
      ) : null}
      <p className="mt-4 text-xs leading-5 text-zinc-500">
        Estimativa matemática, não previsão do Google. A nota exibida pode ser arredondada, o histórico real pode diferir do valor informado e avaliações podem levar tempo para atualizar. Nunca condicione benefícios a avaliações positivas nem selecione apenas clientes satisfeitos para pedir avaliações.
      </p>
    </section>
  );
}
