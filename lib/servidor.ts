/* Utilidades das rotas de API: IP, limite de envios e respostas. */

const janelas = new Map<string, number[]>();
/**
 * Limite simples por IP (memória da função). Na Vercel cada instância tem sua memória,
 * então é um freio contra abuso grosseiro, não uma garantia. Se aparecer abuso, usar Cloudflare Turnstile.
 */
export function dentroDoLimite(chave: string, max: number, janelaMs = 3600_000, agora = Date.now()): boolean {
  const lista = (janelas.get(chave) ?? []).filter(t => agora - t < janelaMs);
  if (lista.length >= max) { janelas.set(chave, lista); return false; }
  lista.push(agora);
  janelas.set(chave, lista);
  if (janelas.size > 5000) for (const [k, ts] of janelas) if (!ts.some(t => agora - t < janelaMs)) janelas.delete(k);
  return true;
}

export function ipDe(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'desconhecido';
}

export const erro = (status: number, mensagem: string, extra: Record<string, unknown> = {}) =>
  Response.json({ ok: false, erro: mensagem, ...extra }, { status });

export async function lerJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const txt = await req.text();
    if (txt.length > 100_000) return null;
    const j = JSON.parse(txt);
    return j && typeof j === 'object' && !Array.isArray(j) ? j : null;
  } catch { return null; }
}
