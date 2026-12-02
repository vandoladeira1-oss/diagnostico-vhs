/*
 * Envio de uma linha para a planilha de leads (Google Apps Script publicado como App da Web).
 * A ordem de COLUNAS precisa ser a mesma do cabeçalho em apps-script/Code.gs
 * (há um teste que confere).
 */
import type { Estado, Resultado } from './diagnostico';
import type { IcpResultado } from './icp';
import type { Relatorio } from './prompt';
import type { Utm } from './validacao';
import { normalizarWhats } from './validacao';

export const COLUNAS = [
  'ID', 'Status do funil', 'Data/hora', 'Tier ICP', 'Pontos ICP', 'Ação', 'Prazo de contato', 'Status',
  'Dono do contato', 'Motivo do ICP', 'Responsável', 'Empresa', 'CNPJ', 'WhatsApp', 'Link WhatsApp', 'E-mail',
  'Cidade/UF', 'Segmento', 'Atividade', 'Regime tributário', 'Anos de operação', 'Funcionários',
  'Faturamento médio/mês', 'Resultado operacional/mês', 'Score', 'Classificação', 'Travas de segurança',
  'Nota Gestão PPS', 'Alertas', 'Confiança dos dados', 'Resumo da IA', 'Prioridades da IA',
  'Consentimento LGPD', 'Origem (UTM)', 'JSON completo',
] as const;

/** Quem a equipe definiu como responsável padrão pelos contatos. */
export const DONO_PADRAO = 'Vando Ladeira';
export const IA_FALHOU = 'falhou — gerar manualmente';

export const dataHoraBR = (d: Date) => d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');

/** Evita que um texto digitado vire fórmula na planilha (=, +, -, @) e força texto em números longos. */
export function celulaTexto(s: string | undefined | null): string {
  const t = String(s ?? '');
  if (t === '') return '';
  return /^[=+\-@]/.test(t) || /^\d{6,}$/.test(t) ? "'" + t : t;
}
const numero = (s: string | undefined) => { const x = parseFloat(String(s ?? '').replace(',', '.')); return isFinite(x) ? x : ''; };

export interface DadosLinha {
  id: string;
  funil: 'Parcial' | 'Completo';
  agora: Date;
  estado: Estado;
  calc: Resultado | null;
  icp: IcpResultado;
  relatorio: Relatorio | null;
  /** true quando a IA foi chamada e falhou (escreve IA_FALHOU nas colunas da IA) */
  iaFalhou: boolean;
  consentimento: string;
  utm: Utm;
}

export function montarLinha(x: DadosLinha): (string | number)[] {
  const v = x.estado.v, c = x.calc;
  const w = normalizarWhats(v.whats);
  const utm = [x.utm.source, x.utm.medium, x.utm.campaign].filter(Boolean).join('/');
  const iaTexto = (s: string) => x.funil === 'Parcial' ? '' : x.iaFalhou ? IA_FALHOU : s;
  const linha: Record<(typeof COLUNAS)[number], string | number> = {
    'ID': x.id,
    'Status do funil': x.funil,
    'Data/hora': dataHoraBR(x.agora),
    'Tier ICP': x.icp.tier,
    'Pontos ICP': x.icp.pontos,
    'Ação': x.icp.acao,
    'Prazo de contato': x.icp.prazo ? dataHoraBR(x.icp.prazo) : '—',
    'Status': 'Novo',
    'Dono do contato': DONO_PADRAO,
    'Motivo do ICP': celulaTexto(x.icp.motivo),
    'Responsável': celulaTexto(v.resp),
    'Empresa': celulaTexto(v.nome),
    'CNPJ': celulaTexto(v.cnpj),
    'WhatsApp': w ? "'" + w : celulaTexto(v.whats),
    'Link WhatsApp': w ? `https://wa.me/${w}` : '',
    'E-mail': celulaTexto(v.email),
    'Cidade/UF': celulaTexto(v.cid),
    'Segmento': v.seg ?? '',
    'Atividade': celulaTexto(v.ativ),
    'Regime tributário': v.reg ?? '',
    'Anos de operação': numero(v.anos),
    'Funcionários': numero(v.func),
    'Faturamento médio/mês': numero(v.rb),
    'Resultado operacional/mês': c ? Math.round(c.RO) : '',
    'Score': c ? c.score : '',
    'Classificação': c ? c.cl : '',
    'Travas de segurança': c ? c.locks.join('; ') : '',
    'Nota Gestão PPS': c && c.dims.gest != null ? Math.round(c.dims.gest) : '',
    'Alertas': c ? c.al.map(a => a[0]).join('; ') : '',
    'Confiança dos dados': c ? c.conf : '',
    'Resumo da IA': iaTexto(celulaTexto(x.relatorio?.resumo)),
    'Prioridades da IA': iaTexto(celulaTexto((x.relatorio?.prioridades ?? []).map((p, i) => `${i + 1}. ${p.titulo} (${p.indicador})`).join(' | '))),
    'Consentimento LGPD': x.consentimento,
    'Origem (UTM)': celulaTexto(utm),
    'JSON completo': JSON.stringify({ estado: x.estado, utm: x.utm, icp: x.icp, relatorio: x.relatorio }),
  };
  return COLUNAS.map(k => linha[k]);
}

export class ErroPlanilha extends Error {}

/** Grava (ou atualiza pela coluna ID) uma linha. Lança ErroPlanilha se não conseguir. */
export async function gravarLinha(linha: (string | number)[]): Promise<void> {
  const url = process.env.SHEETS_WEBHOOK_URL, token = process.env.SHEETS_WEBHOOK_TOKEN;
  if (!url || !token) throw new ErroPlanilha('SHEETS_WEBHOOK_URL/SHEETS_WEBHOOK_TOKEN não configurados');
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token, linha }),
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new ErroPlanilha('falha de rede: ' + String(e));
  }
  const txt = await res.text();
  let j: { ok?: boolean; erro?: string } = {};
  try { j = JSON.parse(txt); } catch { throw new ErroPlanilha(`resposta não-JSON (${res.status}): ${txt.slice(0, 200)}`); }
  if (!j.ok) throw new ErroPlanilha('Apps Script respondeu erro: ' + (j.erro ?? 'desconhecido'));
}
