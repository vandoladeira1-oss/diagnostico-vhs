import { calc, EX, missing, STEPS } from '@/lib/diagnostico';
import { gerarRelatorio } from '@/lib/ia';
import { calcularIcp } from '@/lib/icp';
import { dentroDoLimite, erro, ipDe, lerJson } from '@/lib/servidor';
import { dataHoraBR, gravarLinha, montarLinha } from '@/lib/sheets';
import { emailValido, limparEstado, limparUtm, normalizarWhats, UUID_RE } from '@/lib/validacao';

export const maxDuration = 60;

/**
 * Recebe o diagnóstico completo.
 * Ordem: validar → recalcular → ICP → IA → gravar planilha → responder.
 * Nunca perde o lead por causa da IA; se a planilha falhar, o JSON vai para o log.
 */
export async function POST(req: Request) {
  const body = await lerJson(req);
  if (!body) return erro(400, 'Corpo inválido.');

  const id = typeof body.id === 'string' && UUID_RE.test(body.id) ? body.id : crypto.randomUUID();
  // honeypot: robô preencheu o campo escondido → finge sucesso e não grava nada
  if (body.site) return Response.json({ ok: true, id, relatorio: null, ia: 'sem-chave' });

  if (!dentroDoLimite('diag:' + ipDe(req), 5)) return erro(429, 'Muitos envios em pouco tempo. Tente de novo mais tarde.');
  if (body.consentimento !== true) return erro(400, 'É preciso autorizar o uso dos dados para gerar o diagnóstico.');

  const { estado, erros } = limparEstado(body.estado);
  if (erros.length) return erro(400, 'Há valores inválidos no formulário.', { detalhes: erros });
  const falta = STEPS.flatMap((_s, i) => missing(estado, i));
  if (falta.length) return erro(400, 'Há campos obrigatórios sem resposta.', { campos: falta });
  if (!normalizarWhats(estado.v.whats)) return erro(400, 'WhatsApp inválido. Use DDD + número.', { campos: ['whats'] });
  if (!emailValido(estado.v.email)) return erro(400, 'E-mail inválido.', { campos: ['email'] });

  const agora = new Date();
  const c = calc(estado); // valor oficial: o servidor nunca confia no score do navegador

  // dados de exemplo nunca vão para a planilha
  const ehExemplo = estado.v.nome === EX.v.nome && estado.v.email === EX.v.email;

  const icp = calcularIcp(estado, c, agora);
  const ia = await gerarRelatorio(estado);
  const relatorio = ia.status === 'ok' ? ia.relatorio : null;
  if (ia.status === 'falhou') console.error('[diagnostico] IA falhou', { id, motivo: ia.motivo });

  if (!ehExemplo) {
    const linha = montarLinha({
      id, funil: 'Completo', agora, estado, calc: c, icp, relatorio,
      iaFalhou: ia.status !== 'ok',
      consentimento: 'Sim — ' + dataHoraBR(agora),
      utm: limparUtm(body.utm),
    });
    try {
      await gravarLinha(linha);
    } catch (e) {
      // não perder o dado: fica no log da Vercel para reprocessar
      console.error('[diagnostico] PLANILHA FALHOU — lead abaixo', String(e), JSON.stringify({ linha }));
    }
  }

  return Response.json({ ok: true, id, score: c.score, cl: c.cl, relatorio, ia: ia.status });
}
