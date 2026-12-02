/*
 * Prompt da IA: RULES e payload() copiados do artefato.
 * payload() NÃO envia nome, CNPJ, e-mail nem WhatsApp para a IA.
 */
import { calc, checks, R as fmt, STEPS, STN, type Estado } from './diagnostico';

export const RULES = 'Você é consultor financeiro sênior da VHS Soluções Contábeis e Empresariais e escreve o relatório de diagnóstico para o dono de uma pequena empresa brasileira.\nRegras:\n1. Use somente os números do JSON. Nunca recalcule, estime ou crie valores.\n2. Não cite leis, alíquotas ou normas tributárias. Assunto fiscal vira "ponto a revisar com a contabilidade".\n3. Todo achado segue: número, o que significa, consequência para o negócio.\n4. Linguagem de empresário, frases curtas, trate por "sua empresa". Português do Brasil.\n5. Tom direto e respeitoso, sem alarmismo e sem elogio vazio.\n6. Se os dados se contradizem, apresente como pergunta a investigar.\n7. Sinalize dados estimados ou a validar.\n8. Prioridades: no máximo 3, cada uma com o indicador que deve melhorar. Diga o que atacar, sem passo a passo; o plano detalhado é apresentado na reunião de devolutiva.\n9. Não prometa resultados. Indicadores com situação "Leitura por segmento" não têm faixa fixa: interprete-os considerando o segmento.\nResponda apenas com JSON neste formato: {"resumo":"2 a 3 frases com a situação geral","achados":["3 achados"],"dimensoes":{"rentabilidade":"1 parágrafo","caixa":"1 parágrafo","endividamento":"1 parágrafo","gestao":"1 parágrafo sobre Pessoas, Processos e Sistema"},"riscos":["até 5 riscos, do mais grave ao menos grave"],"prioridades":[{"titulo":"o que atacar","indicador":"indicador que deve melhorar","porque":"1 frase"}]}\nDados do diagnóstico:\n';

export function payload(S: Estado) {
  const c = calc(S), w = checks(S);
  const ind: Record<string, { valor: string; situacao: string }> = {};
  for (const k in c.I) { const x = c.I[k]; ind[x.nm] = { valor: x.f(x.v), situacao: STN[x.st] }; }
  return {
    empresa: { segmento: S.v.seg, atividade: S.v.ativ, regime: S.v.reg, anos: S.v.anos, funcionarios: S.v.func, socios: S.v.socios },
    classificacao: c.cl, score: c.score, travas: c.locks,
    notas_dimensao: { rentabilidade: c.dims.rent, caixa: c.dims.cx, endividamento: c.dims.div, gestao_pps: c.dims.gest },
    pps_pilares: { pessoas: c.pil[0], processos: c.pil[1], sistema: c.pil[2] },
    dre_mensal: { faturamento: fmt(c.RB), custos_variaveis: fmt(c.CV), margem_contribuicao: fmt(c.MC), despesas_fixas: fmt(c.CF), resultado_operacional: fmt(c.RO), juros_estimados: fmt(c.J), lucro_liquido_gerencial: fmt(c.LG) },
    indicadores: ind, alertas: c.al.map(a => a[0]), dados_a_validar: w, confianca_dados: c.conf,
    blocos_estimados: Object.entries(S.ori).filter(([, v]) => v === 'Estimativa').map(([k]) => STEPS[+k].t),
    dividas_sem_taxa: c.unk,
  };
}
/** Texto completo enviado à IA (igual ao artefato: RULES + JSON indentado com 1 espaço). */
export const promptCompleto = (S: Estado) => RULES + JSON.stringify(payload(S), null, 1);

export interface Relatorio {
  resumo: string;
  achados: string[];
  dimensoes: { rentabilidade?: string; caixa?: string; endividamento?: string; gestao?: string };
  riscos: string[];
  prioridades: { titulo: string; indicador: string; porque: string }[];
}

/**
 * Lê a resposta da IA. Aceita JSON puro, JSON dentro de ```json``` ou com texto em volta
 * (extrai o primeiro bloco {...} balanceado). Retorna null se não der para aproveitar.
 */
export function parseRelatorio(texto: string): Relatorio | null {
  const tentar = (s: string) => { try { return JSON.parse(s); } catch { return undefined; } };
  let obj = tentar(texto.trim());
  if (obj === undefined) {
    const bloco = primeiroObjeto(texto);
    if (bloco) obj = tentar(bloco);
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const strs = (a: unknown) => Array.isArray(a) ? a.filter(x => x != null).map(String) : [];
  const resumo = typeof obj.resumo === 'string' ? obj.resumo : '';
  if (!resumo) return null;
  const d = obj.dimensoes && typeof obj.dimensoes === 'object' ? obj.dimensoes : {};
  return {
    resumo,
    achados: strs(obj.achados),
    dimensoes: { rentabilidade: str(d.rentabilidade), caixa: str(d.caixa), endividamento: str(d.endividamento), gestao: str(d.gestao) },
    riscos: strs(obj.riscos),
    prioridades: (Array.isArray(obj.prioridades) ? obj.prioridades : []).slice(0, 3).map((p: Record<string, unknown>) => ({ titulo: String(p?.titulo ?? ''), indicador: String(p?.indicador ?? ''), porque: String(p?.porque ?? '') })),
  };
}
const str = (x: unknown) => typeof x === 'string' ? x : undefined;

function primeiroObjeto(s: string): string | null {
  const ini = s.indexOf('{');
  if (ini < 0) return null;
  let prof = 0, emString = false, esc = false;
  for (let i = ini; i < s.length; i++) {
    const ch = s[i];
    if (emString) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') emString = false; continue; }
    if (ch === '"') emString = true;
    else if (ch === '{') prof++;
    else if (ch === '}') { prof--; if (prof === 0) return s.slice(ini, i + 1); }
  }
  return null;
}
