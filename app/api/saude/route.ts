import { testarIa } from '@/lib/ia';
import { dentroDoLimite, ipDe } from '@/lib/servidor';

export const maxDuration = 30;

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
    SHEETS_WEBHOOK_URL_formato_ok: /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url.trim()),
    SHEETS_WEBHOOK_TOKEN: !!process.env.SHEETS_WEBHOOK_TOKEN,
    VHS_WHATSAPP: !!process.env.VHS_WHATSAPP,
  };
  const ia = await testarIa();
  return Response.json({ variaveis, ia }, { headers: { 'Cache-Control': 'no-store' } });
}
