import { testarIa } from '@/lib/ia';
import { dentroDoLimite, ipDe } from '@/lib/servidor';

export const maxDuration = 30;

/** Fala com o Apps Script mandando uma linha vazia: ele confere o token e recusa a linha, sem gravar nada. */
async function testarPlanilha(url: string, token: string): Promise<{ ok: boolean; motivo: string }> {
  if (!url || !token) return { ok: false, motivo: 'variáveis da planilha não configuradas' };
  try {
    const r = await fetch(url.trim(), {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, linha: [] }), redirect: 'follow', signal: AbortSignal.timeout(15_000),
    });
    const texto = await r.text();
    let j: { ok?: boolean; erro?: string } | null = null;
    try { j = JSON.parse(texto); } catch { /* não é JSON */ }
    if (!j) return { ok: false, motivo: `o endereço respondeu HTTP ${r.status} sem JSON (implantação errada ou sem acesso "Qualquer pessoa")` };
    if (j.erro === 'token') return { ok: false, motivo: 'o TOKEN do Code.gs é diferente de SHEETS_WEBHOOK_TOKEN (ou o script não foi reimplantado depois de trocar)' };
    if (j.erro && /colunas/.test(j.erro)) return { ok: true, motivo: 'script respondeu e o token confere (nada foi gravado)' };
    return { ok: false, motivo: `resposta do script: ${j.erro ?? JSON.stringify(j)}` };
  } catch (e) {
    return { ok: false, motivo: `não consegui falar com o script: ${String(e)}` };
  }
}

/**
 * Verificação rápida da configuração em produção.
 * Não grava nada na planilha e nunca mostra valores das variáveis, só se estão preenchidas.
 * A chamada de teste à IA custa uma fração de centavo; limite de 5 por hora por IP.
 */
export async function GET(req: Request) {
  if (!dentroDoLimite('saude:' + ipDe(req), 5)) return Response.json({ erro: 'Muitas verificações. Tente mais tarde.' }, { status: 429 });
  const url = process.env.SHEETS_WEBHOOK_URL ?? '';
  const variaveis = {
    ANTHROPIC_API_KEY: !!process.env.ANTHROPIC_API_KEY,
    SHEETS_WEBHOOK_URL: !!url,
    SHEETS_WEBHOOK_URL_dicas: {
      comeca_com_script_google: url.trim().startsWith('https://script.google.com/'),
      termina_em_exec: url.trim().endsWith('/exec'),
      termina_em_dev: url.trim().endsWith('/dev'),
      tem_espaco_no_comeco_ou_fim: url !== url.trim(),
    },
    SHEETS_WEBHOOK_TOKEN: !!process.env.SHEETS_WEBHOOK_TOKEN,
    VHS_WHATSAPP: !!process.env.VHS_WHATSAPP,
  };
  const [ia, planilha] = await Promise.all([testarIa(), testarPlanilha(url, process.env.SHEETS_WEBHOOK_TOKEN ?? '')]);
  return Response.json({ variaveis, ia, planilha }, { headers: { 'Cache-Control': 'no-store' } });
}
