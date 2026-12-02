import { calcularIcp } from '@/lib/icp';
import { dentroDoLimite, erro, ipDe, lerJson } from '@/lib/servidor';
import { dataHoraBR, gravarLinha, montarLinha } from '@/lib/sheets';
import { limparEstado, limparUtm, normalizarWhats, UUID_RE } from '@/lib/validacao';

export const maxDuration = 20;

/**
 * Lead parcial: chamado quando o bloco de contato/perfil termina.
 * Grava a linha com Status do funil = Parcial; o diagnóstico completo depois atualiza a mesma linha (mesmo ID).
 */
export async function POST(req: Request) {
  const body = await lerJson(req);
  if (!body) return erro(400, 'Corpo inválido.');
  if (typeof body.id !== 'string' || !UUID_RE.test(body.id)) return erro(400, 'ID inválido.');
  if (body.site) return Response.json({ ok: true });
  if (!dentroDoLimite('parcial:' + ipDe(req), 10)) return erro(429, 'Muitos envios em pouco tempo.');
  if (body.avisoAceito !== true) return erro(400, 'Aviso de privacidade não aceito.');

  const { estado, erros } = limparEstado(body.estado);
  if (erros.length) return erro(400, 'Há valores inválidos.', { detalhes: erros });
  if (!estado.v.resp || !estado.v.nome || !normalizarWhats(estado.v.whats)) return erro(400, 'Faltam nome, empresa ou WhatsApp válido.');

  const agora = new Date();
  const icp = calcularIcp(estado, null, agora);
  const linha = montarLinha({
    id: body.id, funil: 'Parcial', agora, estado, calc: null, icp, relatorio: null, iaFalhou: false,
    consentimento: 'Aviso de privacidade aceito — ' + dataHoraBR(agora),
    utm: limparUtm(body.utm),
  });
  try {
    await gravarLinha(linha);
  } catch (e) {
    console.error('[lead-parcial] PLANILHA FALHOU — lead abaixo', String(e), JSON.stringify({ linha }));
  }
  return Response.json({ ok: true });
}
