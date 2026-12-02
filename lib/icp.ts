/*
 * ICP da VHS: quem vale a ligação.
 * Todos os números ficam nas constantes abaixo para ajustar sem mexer na lógica.
 *
 * Definido com o dono (dez/2026):
 *  - faturamento ideal: acima de R$ 30 mil/mês
 *  - MEI: desqualificado
 *  - região: Brasil todo (qualquer cidade preenchida pontua)
 */
import type { Estado, Resultado } from './diagnostico';
import { emailValido, FATURAMENTO_ABSURDO, normalizarWhats, pareceLixo } from './validacao';

export const ICP = {
  faturamentoMinimo: 10_000,
  /** faixas de faturamento médio mensal → pontos (min inclusivo, max exclusivo) */
  porte: [
    { min: 10_000, max: 30_000, pts: 10 },
    { min: 30_000, max: Infinity, pts: 30 },
  ],
  regimeConhecido: 10, // Simples, Presumido ou Real
  regimeNaoSei: 15, // sinal forte de dor de gestão
  equipePequena: 5, // 1–4 funcionários
  equipeMaior: 10, // 5 ou mais
  dor: { Risco: 20, Atenção: 20, Crítico: 12, Saudável: 5 } as Record<string, number>,
  ppsBaixo: { limite: 50, pts: 15 },
  ppsMedio: { limite: 75, pts: 8 },
  misturaPfPj: 5,
  /** true = atende o Brasil todo: qualquer cidade preenchida pontua */
  regiaoTodoBrasil: true,
  cidadesAtendidas: ['imperatriz'] as string[], // usado só se regiaoTodoBrasil = false
  regiao: 10,
  confiancaBaixa: -5,
  tierA: 70,
  tierB: 45,
};

export type Tier = 'A' | 'B' | 'C';
export interface IcpResultado {
  tier: Tier;
  pontos: number;
  motivo: string;
  acao: string;
  /** null = sem prazo */
  prazo: Date | null;
  desqualificado: boolean;
}

export const ACOES = {
  A: 'LIGAR/WHATSAPP EM ATÉ 24H — oferecer reunião de devolutiva gratuita. Abrir pela prioridade nº 1 da IA.',
  B: 'Enviar devolutiva por WhatsApp em até 3 dias e convidar para a reunião. Se não responder, follow-up em 7 dias.',
  C: 'Não priorizar. Só mensagem de agradecimento com o relatório; entra em lista de conteúdo.',
  parcial: 'Parcial — mandar WhatsApp perguntando se quer ajuda para terminar o diagnóstico.',
};

const HORA = 3600_000;
const brl = (x: number) => x >= 1_000_000
  ? 'R$ ' + (x / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi'
  : x >= 1000 ? 'R$ ' + Math.round(x / 1000) + ' mil' : 'R$ ' + Math.round(x);
const nomeRegime = (r: string) => r === 'Simples Nacional' ? 'Simples' : r === 'Lucro Presumido' ? 'Presumido' : r === 'Lucro Real' ? 'Real' : r;

/**
 * Calcula o ICP.
 * @param c resultado de calc(); passe null para lead parcial (só perfil).
 */
export function calcularIcp(S: Estado, c: Resultado | null, agora: Date = new Date()): IcpResultado {
  const v = S.v;
  const rb = parseFloat(String(v.rb ?? '').replace(',', '.')) || 0;
  const parcial = c == null;

  // ---- desqualificadores ----
  const desq: string[] = [];
  if (v.reg === 'MEI') desq.push('MEI');
  if (rb > 0 && rb < ICP.faturamentoMinimo) desq.push(`faturamento ${brl(rb)}/mês abaixo de ${brl(ICP.faturamentoMinimo)}`);
  if (!parcial && rb === 0) desq.push('sem faturamento informado');
  if (!normalizarWhats(v.whats) && !emailValido(v.email)) desq.push('sem WhatsApp nem e-mail válidos');
  if (rb >= FATURAMENTO_ABSURDO) desq.push('faturamento absurdo');
  const lixo = ['nome', 'resp', 'ativ', 'cid'].filter(k => pareceLixo(v[k]));
  if (lixo.length) desq.push('dados de teste/lixo em ' + lixo.join(', '));
  if (desq.length) {
    return { tier: 'C', pontos: 0, motivo: 'Desqualificado: ' + desq.join('; '), acao: ACOES.C, prazo: null, desqualificado: true };
  }

  // ---- pontuação ----
  const itens: string[] = [];
  let pts = 0;
  const soma = (rotulo: string, p: number) => { if (p === 0) return; pts += p; itens.push(`${rotulo} (${p > 0 ? '+' : ''}${p})`); };

  const faixa = ICP.porte.find(f => rb >= f.min && rb < f.max);
  if (faixa) soma(`Fat. ${brl(rb)}`, faixa.pts);

  if (v.reg === 'Não sei') soma('Regime "não sei"', ICP.regimeNaoSei);
  else if (v.reg) soma(nomeRegime(v.reg), ICP.regimeConhecido);

  const func = parseFloat(String(v.func ?? '')) || 0;
  if (func >= 5) soma(`${func} func.`, ICP.equipeMaior);
  else if (func >= 1) soma(`${func} func.`, ICP.equipePequena);

  if (c) {
    soma(c.cl, ICP.dor[c.cl] ?? 0);
    const g = c.dims.gest;
    if (g != null) {
      if (g < ICP.ppsBaixo.limite) soma(`PPS ${Math.round(g)}`, ICP.ppsBaixo.pts);
      else if (g < ICP.ppsMedio.limite) soma(`PPS ${Math.round(g)}`, ICP.ppsMedio.pts);
    }
    if (v.conta === 'Não' || (v.pfpj && v.pfpj !== 'Não')) soma('Mistura PF/PJ', ICP.misturaPfPj);
  }

  const cid = String(v.cid ?? '').trim();
  const naRegiao = ICP.regiaoTodoBrasil ? cid !== '' : ICP.cidadesAtendidas.some(x => semAcento(cid).includes(semAcento(x)));
  if (naRegiao) soma(cid.split('/')[0].trim() || cid, ICP.regiao);

  if (c && c.conf === 'Baixa') soma('Confiança baixa', ICP.confiancaBaixa);

  pts = Math.max(0, Math.min(100, pts));
  const tier: Tier = pts >= ICP.tierA ? 'A' : pts >= ICP.tierB ? 'B' : 'C';
  const motivo = (itens.join(' · ') || 'Nenhum critério pontuou') + ` = ${pts}` + (parcial ? ' (parcial: só perfil)' : '');

  if (parcial) return { tier, pontos: pts, motivo, acao: ACOES.parcial, prazo: new Date(agora.getTime() + 24 * HORA), desqualificado: false };
  const acao = ACOES[tier];
  const prazo = tier === 'A' ? new Date(agora.getTime() + 24 * HORA) : tier === 'B' ? new Date(agora.getTime() + 72 * HORA) : null;
  return { tier, pontos: pts, motivo, acao, prazo, desqualificado: false };
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
