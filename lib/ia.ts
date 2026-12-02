/*
 * Chamada à API da Anthropic (só no servidor).
 * Sem ANTHROPIC_API_KEY → modo "sem IA": devolve null e o resto funciona.
 */
import Anthropic from '@anthropic-ai/sdk';
import type { Estado } from './diagnostico';
import { parseRelatorio, promptCompleto, type Relatorio } from './prompt';

export const MODELO = 'claude-sonnet-5-5';
/** Tempo máximo esperando a IA antes de desistir e salvar o lead sem relatório. */
export const TEMPO_IA_MS = 35_000;

export type ResultadoIa =
  | { status: 'ok'; relatorio: Relatorio }
  | { status: 'sem-chave' }
  | { status: 'falhou'; motivo: string };

/** Mesma chamada usada no relatório (modelo, esforço, fallback). */
function chamar(client: Anthropic, conteudo: string, maxTokens: number) {
  return client.beta.messages.create({
    model: MODELO,
    max_tokens: maxTokens,
    // Relatório curto e factual: esforço baixo deixa a resposta rápida (cabe no tempo da Vercel).
    // Obs.: este modelo não aceita "temperature"; o controle de estilo fica no prompt (RULES).
    output_config: { effort: 'low' },
    // Se o filtro de segurança recusar por engano, a própria API tenta outro modelo.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: conteudo }],
  });
}

/** Traduz o erro da API num motivo legível (nunca inclui a chave). */
function motivoDoErro(e: unknown): string {
  if (e instanceof Anthropic.APIConnectionTimeoutError) return 'tempo esgotado';
  if (e instanceof Anthropic.AuthenticationError) return 'chave da API inválida';
  if (e instanceof Anthropic.PermissionDeniedError) return `sem permissão: ${e.message}`;
  if (e instanceof Anthropic.RateLimitError) return 'limite de uso da API';
  if (e instanceof Anthropic.APIError) {
    const msg = e.message || '';
    if (/credit balance/i.test(msg)) return 'conta da Anthropic sem crédito (Billing)';
    return `erro da API ${e.status ?? ''}: ${msg}`;
  }
  return String(e);
}

export async function gerarRelatorio(S: Estado): Promise<ResultadoIa> {
  if (!process.env.ANTHROPIC_API_KEY) return { status: 'sem-chave' };
  const client = new Anthropic({ timeout: TEMPO_IA_MS, maxRetries: 0 });
  try {
    const msg = await chamar(client, promptCompleto(S), 6000);
    if (msg.stop_reason === 'refusal') return { status: 'falhou', motivo: 'recusa do modelo' };
    const texto = msg.content.flatMap(b => b.type === 'text' ? [b.text] : []).join('');
    const rel = parseRelatorio(texto);
    if (!rel) return { status: 'falhou', motivo: `resposta fora do formato (stop_reason=${msg.stop_reason})` };
    return { status: 'ok', relatorio: rel };
  } catch (e) {
    return { status: 'falhou', motivo: motivoDoErro(e) };
  }
}

/** Chamada mínima para conferir se a chave e a conta estão funcionando (usada em /api/saude). */
export async function testarIa(): Promise<{ ok: boolean; motivo?: string; ms: number }> {
  const t0 = Date.now();
  if (!process.env.ANTHROPIC_API_KEY) return { ok: false, motivo: 'ANTHROPIC_API_KEY não configurada', ms: 0 };
  const key = process.env.ANTHROPIC_API_KEY;
  if (key !== key.trim()) return { ok: false, motivo: 'a chave tem espaço ou quebra de linha no começo/fim', ms: 0 };
  const client = new Anthropic({ timeout: 20_000, maxRetries: 0 });
  try {
    const msg = await chamar(client, 'Responda apenas com a palavra ok.', 200);
    return msg.stop_reason === 'refusal' ? { ok: false, motivo: 'recusa do modelo', ms: Date.now() - t0 } : { ok: true, ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, motivo: motivoDoErro(e), ms: Date.now() - t0 };
  }
}
