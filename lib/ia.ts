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

export async function gerarRelatorio(S: Estado): Promise<ResultadoIa> {
  if (!process.env.ANTHROPIC_API_KEY) return { status: 'sem-chave' };
  const client = new Anthropic({ timeout: TEMPO_IA_MS, maxRetries: 0 });
  try {
    const msg = await client.beta.messages.create({
      model: MODELO,
      max_tokens: 6000,
      // Relatório curto e factual: esforço baixo deixa a resposta rápida (cabe no tempo da Vercel).
      // Obs.: este modelo não aceita "temperature"; o controle de estilo fica no prompt (RULES).
      output_config: { effort: 'low' },
      // Se o filtro de segurança recusar por engano, a própria API tenta outro modelo.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: promptCompleto(S) }],
    });
    if (msg.stop_reason === 'refusal') return { status: 'falhou', motivo: 'recusa do modelo' };
    const texto = msg.content.flatMap(b => b.type === 'text' ? [b.text] : []).join('');
    const rel = parseRelatorio(texto);
    if (!rel) return { status: 'falhou', motivo: `resposta fora do formato (stop_reason=${msg.stop_reason})` };
    return { status: 'ok', relatorio: rel };
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionTimeoutError) return { status: 'falhou', motivo: 'tempo esgotado' };
    if (e instanceof Anthropic.AuthenticationError) return { status: 'falhou', motivo: 'chave da API inválida' };
    if (e instanceof Anthropic.RateLimitError) return { status: 'falhou', motivo: 'limite de uso da API' };
    if (e instanceof Anthropic.APIError) return { status: 'falhou', motivo: `erro da API ${e.status ?? ''}: ${e.message}` };
    return { status: 'falhou', motivo: String(e) };
  }
}
