/*
 * Lógica do diagnóstico, portada de docs/artefato-original.html SEM alterar fórmulas.
 * Mesmo código roda no navegador (prévia ao vivo) e no servidor (valor oficial).
 * A diferença em relação ao artefato: em vez de ler a variável global S,
 * cada função recebe o estado (Estado) como parâmetro.
 * Testes em tests/diagnostico.test.ts comparam com valores gerados pelo próprio artefato.
 */

export const SEG = ['Comércio', 'Serviços', 'Indústria', 'Alimentação', 'Saúde', 'Confecção/personalização', 'Outro'];
export const REG = ['MEI', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'Não sei'];
export const ORI = ['Contabilidade', 'Sistema de gestão', 'Extrato bancário', 'Estimativa'];
export const DT = ['Empréstimo', 'Financiamento', 'Cheque especial', 'Cartão de crédito', 'Parcelamento de impostos', 'Acordo com fornecedor'];
export const ATRASO_ST = ['Sem atraso', 'Parcelado e em dia', 'Em aberto'];
export const PFPJ = ['Não', 'Às vezes', 'Sim'];
export const CONTA = ['Sim', 'Não'];

export const PPS: [string, string[]][] = [
  ['Pessoas', [
    'Existe uma pessoa responsável pelo financeiro, com função clara.',
    'Os sócios retiram um pró-labore fixo, e não "o que sobra".',
    'Quem registra entradas e saídas sabe classificar corretamente as despesas.',
    'As decisões de compra, preço e desconto têm regra ou alçada definida.',
    'Os sócios olham os números da empresa pelo menos uma vez por mês.',
  ]],
  ['Processos', [
    'Todas as entradas e saídas são registradas no dia em que acontecem.',
    'Contas a pagar e a receber são controladas com vencimento.',
    'O saldo do controle é conferido com o extrato bancário todo mês.',
    'O preço de venda é calculado a partir de custos, impostos e margem.',
    'Existe uma meta ou orçamento mensal de vendas e despesas.',
  ]],
  ['Sistema', [
    'A empresa usa sistema de gestão ou planilha padronizada.',
    'O sistema emite relatório de fluxo de caixa e de contas a pagar e receber.',
    'Existe um plano de contas (categorias fixas de receitas e despesas).',
    'A empresa tem DRE gerencial mensal.',
    'A contabilidade entrega balancete ou DRE com regularidade e os sócios usam.',
  ]],
];
export const SCALE = ['Não existe', 'Raramente', 'Com falhas', 'Sempre'];

export type TipoCampo = 'text' | 'sel' | 'num' | 'money' | 'pct';
/** [chave, rótulo, tipo, obrigatório, opções] */
export type Campo = [string, string, TipoCampo, 0 | 1, string[]?];
export interface Etapa { t: string; d?: string; o?: 1; f?: Campo[]; debts?: 1; pps?: 1; res?: 1 }

export const STEPS: Etapa[] = [
  { t: 'Perfil', d: 'Quem é a empresa.', f: [['nome', 'Nome da empresa', 'text', 1], ['resp', 'Seu nome', 'text', 1], ['cnpj', 'CNPJ (opcional)', 'text', 0], ['seg', 'Segmento', 'sel', 1, SEG], ['ativ', 'Atividade principal', 'text', 1], ['reg', 'Regime tributário', 'sel', 1, REG], ['anos', 'Tempo de operação (anos)', 'num', 1], ['func', 'Funcionários registrados', 'num', 1], ['socios', 'Sócios que trabalham na empresa', 'num', 1], ['cid', 'Cidade/UF', 'text', 1], ['email', 'E-mail', 'text', 1], ['whats', 'WhatsApp', 'text', 1]] },
  { t: 'Receitas', d: 'Médias mensais dos últimos 12 meses.', o: 1, f: [['rb', 'Faturamento bruto médio mensal', 'money', 1], ['melhor', 'Faturamento do melhor mês', 'money', 1], ['pior', 'Faturamento do pior mês', 'money', 1], ['prazo', 'Vendas a prazo (% do faturamento)', 'pct', 1], ['devol', 'Devoluções e cancelamentos por mês', 'money', 0]] },
  { t: 'Custos variáveis', d: 'Custos que sobem e descem com as vendas. Média mensal.', o: 1, f: [['imp', 'Impostos sobre vendas (DAS, ICMS, ISS, PIS/COFINS)', 'money', 1], ['cmv', 'Custo das mercadorias, matéria-prima ou insumos vendidos', 'money', 1], ['comis', 'Comissões sobre vendas', 'money', 0], ['taxas', 'Taxas de cartão, maquininha e marketplace', 'money', 1], ['fretes', 'Fretes e embalagens de venda', 'money', 0]] },
  { t: 'Despesas fixas', d: 'Despesas que existem mesmo sem vender. Média mensal.', o: 1, f: [['folha', 'Salários, encargos e benefícios da equipe', 'money', 1], ['prolab', 'Pró-labore dos sócios', 'money', 1], ['aluguel', 'Aluguel, condomínio e IPTU', 'money', 1], ['util', 'Energia, água, internet e telefone', 'money', 1], ['contab', 'Contabilidade, sistemas e assinaturas', 'money', 1], ['mkt', 'Marketing e publicidade', 'money', 0], ['outras', 'Outras despesas fixas', 'money', 0]] },
  { t: 'Capital de giro', d: 'Saldos na data de hoje.', o: 1, f: [['caixa', 'Saldo em caixa e bancos', 'money', 1], ['aplic', 'Aplicações com resgate imediato', 'money', 0], ['receber', 'Total a receber de clientes (inclui cartão)', 'money', 1], ['estoque', 'Estoque a preço de custo', 'money', 0], ['fornec', 'Total a pagar a fornecedores', 'money', 1], ['atraso', 'Impostos, encargos ou contas em atraso', 'money', 1], ['atrasoSt', 'Situação do valor em atraso', 'sel', 0, ATRASO_ST]] },
  { t: 'Dívidas', d: 'Uma linha por dívida. Se não souber a taxa, deixe em branco.', o: 1, debts: 1 },
  { t: 'Retiradas', d: 'Separação entre o dinheiro da empresa e o dos sócios.', f: [['retx', 'Retiradas dos sócios além do pró-labore (por mês)', 'money', 1], ['pfpj', 'A empresa paga contas pessoais dos sócios?', 'sel', 1, PFPJ], ['conta', 'A conta bancária da empresa é separada da pessoal?', 'sel', 1, CONTA]] },
  { t: 'Gestão PPS', d: 'Marque o que melhor descreve a rotina da empresa hoje.', pps: 1 },
  { t: 'Resultado', res: 1 },
];

export interface Divida { tipo: string; saldo: string; parc: string; taxa: string; rest: string }
export interface Estado {
  v: Record<string, string | undefined>;
  debts: Divida[];
  pps: (number | null)[];
  /** origem dos números por índice de etapa (1..5) */
  ori: Record<string, string>;
}

export const EX: Estado = { v: { nome: 'Loja Modelo (exemplo)', resp: 'Maria Exemplo', cnpj: '', seg: 'Comércio', ativ: 'Loja de roupas femininas', reg: 'Simples Nacional', anos: '6', func: '5', socios: '2', cid: 'Imperatriz/MA', email: 'contato@exemplo.com', whats: '(99) 99999-0000', rb: '85000', melhor: '120000', pior: '60000', prazo: '70', devol: '1000', imp: '6800', cmv: '38000', comis: '2500', taxas: '2600', fretes: '600', folha: '14000', prolab: '6000', aluguel: '5500', util: '1400', contab: '1300', mkt: '2000', outras: '1500', caixa: '12000', aplic: '0', receber: '70000', estoque: '95000', fornec: '30000', atraso: '4000', atrasoSt: 'Parcelado e em dia', retx: '2500', pfpj: 'Às vezes', conta: 'Sim' }, debts: [{ tipo: 'Empréstimo', saldo: '60000', parc: '3200', taxa: '2.5', rest: '24' }, { tipo: 'Cheque especial', saldo: '8000', parc: '800', taxa: '8', rest: '' }], pps: [2, 1, 1, 1, 2, 2, 2, 0, 1, 0, 2, 1, 0, 0, 1], ori: { 1: 'Sistema de gestão', 2: 'Estimativa', 3: 'Extrato bancário', 4: 'Sistema de gestão', 5: 'Extrato bancário' } };

export const blank = (): Estado => ({ v: { atrasoSt: 'Sem atraso' }, debts: [], pps: Array(15).fill(null), ori: {} });

// ---------- formatadores (iguais ao artefato) ----------
export const num = (v: unknown): number | null => { const x = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(x) ? x : null; };
const nOf = (S: Estado) => (k: string): number => { const x = parseFloat(String(S.v[k] ?? '').replace(',', '.')); return isFinite(x) ? x : 0; };
export const R = (v: number | null | undefined) => v == null || !isFinite(v) ? '—' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
export const P = (v: number | null | undefined) => v == null || !isFinite(v) ? '—' : (v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
export const D = (v: number | null | undefined) => v == null || !isFinite(v) ? '—' : Math.round(v) + ' dias';
export const X = (v: number | null | undefined) => v == null ? '—' : !isFinite(v) ? 'sem cobertura' : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export type Situacao = 'v' | 'a' | 'r' | 'n';
const hi = (v: number | null, g: number, y: number): Situacao => v == null ? 'n' : v >= g ? 'v' : v >= y ? 'a' : 'r';
const lo = (v: number | null, g: number, y: number): Situacao => v == null ? 'n' : v <= g ? 'v' : v <= y ? 'a' : 'r';
const PTS = { v: 100, a: 50, r: 0 } as const;
export const STN: Record<Situacao, string> = { v: 'Verde', a: 'Amarelo', r: 'Vermelho', n: 'Leitura por segmento' };

export type Dimensao = 'rent' | 'cx' | 'div';
export interface Indicador { nm: string; d: Dimensao; v: number | null; f: (v: number | null) => string; st: Situacao }
export type Classificacao = 'Crítico' | 'Risco' | 'Atenção' | 'Saudável';

export interface Resultado {
  RB: number; CV: number; MC: number; CF: number; RO: number; J: number; PD: number; LG: number; SD: number; unk: number;
  I: Record<string, Indicador>;
  pil: (number | null)[];
  dims: { rent: number | null; cx: number | null; div: number | null; gest: number | null };
  score: number; cl: Classificacao; locks: string[];
  /** [texto, grave] */
  al: [string, boolean][];
  conf: 'Alta' | 'Média' | 'Baixa'; est: number; ok: boolean;
}

export function calc(S: Estado): Resultado {
  const n = nOf(S);
  const RB = n('rb'), CV = n('imp') + n('cmv') + n('comis') + n('taxas') + n('fretes') + n('devol'), MC = RB - CV;
  const CF = n('folha') + n('prolab') + n('aluguel') + n('util') + n('contab') + n('mkt') + n('outras'), RO = MC - CF;
  let J = 0, PD = 0, SD = 0, SDk = 0, unk = 0, cheq = false;
  for (const d of S.debts) { const s = num(d.saldo) || 0, p = num(d.parc) || 0, t = num(d.taxa); SD += s; PD += p; if (t == null) { if (s > 0) unk++; } else { J += s * t / 100; SDk += s; } if (/Cheque|Cartão/.test(d.tipo) && s > 0) cheq = true; }
  const LG = RO - J, cash = n('caixa') + n('aplic'), retx = n('retx');
  const ok = RB > 0, mcp = ok ? MC / RB : null, PE = mcp != null && mcp > 0 ? CF / mcp : null;
  const cmv = n('cmv');
  const ind = (nm: string, d: Dimensao, v: number | null, f: Indicador['f'], st: Situacao = 'n'): Indicador => ({ nm, d, v, f, st });
  const I: Record<string, Indicador> = {
    mc: ind('Margem de contribuição', 'rent', mcp, P),
    fx: ind('Peso dos fixos', 'rent', ok ? CF / RB : null, P),
    mop: ind('Margem operacional', 'rent', ok ? RO / RB : null, P),
    mliq: ind('Margem líquida gerencial', 'rent', ok ? LG / RB : null, P),
    pe: ind('Ponto de equilíbrio (mês)', 'rent', PE, R),
    mseg: ind('Margem de segurança', 'rent', ok ? (PE == null ? -1 : (RB - PE) / RB) : null, P),
    pes: ind('Peso de pessoas', 'rent', ok ? (n('folha') + n('prolab')) / RB : null, P),
    pmr: ind('Prazo médio de recebimento', 'cx', ok ? n('receber') / RB * 30 : null, D),
    pme: ind('Prazo médio de estoque', 'cx', cmv > 0 ? n('estoque') / cmv * 30 : null, D),
    pmp: ind('Prazo médio de pagamento', 'cx', cmv > 0 ? n('fornec') / cmv * 30 : null, D),
    ciclo: ind('Ciclo financeiro', 'cx', ok ? n('receber') / RB * 30 + (cmv > 0 ? (n('estoque') - n('fornec')) / cmv * 30 : 0) : null, D),
    ncg: ind('Necessidade de capital de giro', 'cx', n('receber') + n('estoque') - n('fornec'), R),
    fol: ind('Fôlego de caixa', 'cx', CF + PD > 0 ? cash / (CF + PD) * 30 : null, D),
    ret: ind('Retiradas extras ÷ resultado operacional', 'cx', RO > 0 ? retx / RO : (retx > 0 ? Infinity : 0), v => isFinite(v as number) ? P(v) : 'resultado ≤ 0'),
    atr: ind('Impostos e contas em atraso', 'cx', n('atraso'), R),
    comp: ind('Comprometimento com parcelas', 'div', ok ? PD / RB : null, P),
    cob: ind('Cobertura da dívida', 'div', PD > 0 ? RO / PD : null, v => PD > 0 ? X(v) : 'sem dívidas'),
    custo: ind('Custo médio da dívida (a.m.)', 'div', SDk > 0 ? J / SDk : null, v => v == null ? (SD > 0 ? 'taxa não informada' : 'sem dívidas') : P(v)),
    dfat: ind('Dívida sobre faturamento anual', 'div', ok ? SD / (RB * 12) : null, P),
  };
  I.mop.st = hi(I.mop.v, .10, .03); I.mliq.st = hi(I.mliq.v, .08, .02); I.mseg.st = hi(I.mseg.v, .20, .05); I.fol.st = hi(I.fol.v, 60, 30); I.ciclo.st = lo(I.ciclo.v, 30, 60); I.ret.st = lo(I.ret.v, .70, 1);
  const atrV = I.atr.v as number;
  I.atr.st = atrV <= 0 || S.v.atrasoSt === 'Sem atraso' && atrV <= 0 ? 'v' : S.v.atrasoSt === 'Parcelado e em dia' ? 'a' : 'r';
  I.comp.st = lo(I.comp.v, .10, .20); I.cob.st = PD > 0 ? hi(I.cob.v, 1.5, 1) : 'v'; I.custo.st = SDk > 0 ? lo(J / SDk * 100, 2, 4) : (SD > 0 ? 'n' : 'v'); I.dfat.st = lo(I.dfat.v, .15, .30);
  const pil = PPS.map((_p, i) => { const a = S.pps.slice(i * 5, i * 5 + 5); return a.some(x => x == null) ? null : (a as number[]).reduce((s, x) => s + x, 0) / 15 * 100; });
  const gest = pil.some(x => x == null) ? null : (pil as number[]).reduce((s, x) => s + x, 0) / 3;
  const dm = (k: Dimensao) => { const a = Object.values(I).filter(x => x.d === k && x.st !== 'n'); return a.length ? a.reduce((s, x) => s + PTS[x.st as 'v' | 'a' | 'r'], 0) / a.length : null; };
  const dims = { rent: dm('rent'), cx: dm('cx'), div: dm('div'), gest };
  const W = { rent: .30, cx: .25, div: .20, gest: .25 }; let sw = 0, ss = 0;
  for (const k of Object.keys(W) as (keyof typeof W)[]) { const dv = dims[k]; if (dv != null) { ss += dv * W[k]; sw += W[k]; } }
  const score = sw ? Math.round(ss / sw) : 0;
  let cl: Classificacao = score >= 75 ? 'Saudável' : score >= 50 ? 'Atenção' : score >= 25 ? 'Risco' : 'Crítico';
  const locks: string[] = []; if (ok && RO < 0) locks.push('resultado operacional negativo'); if (I.fol.v != null && I.fol.v < 15) locks.push('fôlego de caixa abaixo de 15 dias'); if (PD > 0 && RO / PD < 1) locks.push('cobertura da dívida abaixo de 1,0');
  if (locks.length && (cl === 'Saudável' || cl === 'Atenção')) cl = 'Risco';
  const al: [string, boolean][] = [];
  if (n('atraso') > 0) al.push(['Há ' + R(n('atraso')) + ' em impostos, encargos ou contas em atraso.', S.v.atrasoSt === 'Em aberto']);
  if (RO > 0 && retx > RO) al.push(['As retiradas extras dos sócios (' + R(retx) + ') são maiores que o resultado operacional (' + R(RO) + ').', true]);
  if (S.v.pfpj && S.v.pfpj !== 'Não') al.push(['A empresa paga contas pessoais dos sócios (' + S.v.pfpj.toLowerCase() + ').', false]);
  if (S.v.conta === 'Não') al.push(['A conta bancária da empresa não é separada da pessoal.', true]);
  if (ok && (n('melhor') - n('pior')) / RB > .5) al.push(['Sazonalidade alta: a diferença entre o melhor e o pior mês é ' + P((n('melhor') - n('pior')) / RB) + ' do faturamento médio.', false]);
  if (cheq) al.push(['A empresa usa cheque especial ou rotativo do cartão, as linhas de crédito mais caras.', true]);
  const est = Object.values(S.ori).filter(x => x === 'Estimativa').length;
  const conf = est === 0 ? 'Alta' : est <= 2 ? 'Média' : 'Baixa';
  return { RB, CV, MC, CF, RO, J, PD, LG, SD, unk, I, pil, dims, score, cl, locks, al, conf, est, ok };
}

export function checks(S: Estado): string[] {
  const n = nOf(S);
  const w: string[] = [];
  if (n('cmv') > n('rb')) w.push('O custo das mercadorias está maior que o faturamento.');
  if (n('rb') > 0 && (n('folha') + n('prolab') + n('aluguel') + n('util') + n('contab') + n('mkt') + n('outras')) > 3 * n('rb')) w.push('As despesas fixas passam de 3 vezes o faturamento.');
  if (n('pior') > n('melhor')) w.push('O pior mês está maior que o melhor mês.');
  if (n('func') > 0 && n('folha') === 0) w.push('Há funcionários registrados, mas a folha está zerada.');
  S.debts.forEach((d, i) => { const sd = num(d.saldo); if ((num(d.parc) || 0) > (sd || 0) && sd != null && sd > 0) w.push('Na dívida ' + (i + 1) + ', a parcela é maior que o saldo devedor.'); });
  return w;
}

/** Campos obrigatórios que faltam numa etapa (igual a missing() do artefato). */
export function missing(S: Estado, i: number): string[] {
  const s = STEPS[i], m: string[] = [];
  if (s.f) s.f.forEach(f => { if (f[3] && String(S.v[f[0]] ?? '').trim() === '') m.push(f[0]); });
  if (s.pps) S.pps.forEach((x, j) => { if (x == null) m.push('pps' + j); });
  return m;
}

/** Texto para o WhatsApp da VHS (igual a sendText() do artefato). */
export function sendText(S: Estado): string {
  const n = nOf(S);
  const c = calc(S), v = S.v, w = checks(S); const L: string[] = [];
  L.push('*Diagnóstico econômico-financeiro*'); L.push('Empresa: ' + (v.nome || '') + (v.cnpj ? ' · CNPJ ' + v.cnpj : '')); L.push('Responsável: ' + (v.resp || '') + ' · ' + (v.whats || '') + ' · ' + (v.email || '')); L.push((v.seg || '') + ' · ' + (v.ativ || '') + ' · ' + (v.reg || '') + ' · ' + (v.cid || '')); L.push(v.anos + ' anos · ' + v.func + ' funcionários · ' + v.socios + ' sócios');
  L.push(''); L.push('*Score ' + c.score + ' · ' + c.cl + '*' + (c.locks.length ? ' (trava: ' + c.locks.join('; ') + ')' : '')); L.push('Rentabilidade ' + Math.round(c.dims.rent ?? 0) + ' · Caixa ' + Math.round(c.dims.cx ?? 0) + ' · Endividamento ' + Math.round(c.dims.div ?? 0) + ' · Gestão ' + (c.dims.gest == null ? '—' : Math.round(c.dims.gest)));
  L.push('PPS: Pessoas ' + Math.round(c.pil[0] ?? 0) + ' · Processos ' + Math.round(c.pil[1] ?? 0) + ' · Sistema ' + Math.round(c.pil[2] ?? 0)); L.push('Confiança dos dados: ' + c.conf);
  L.push(''); L.push('*DRE mensal*'); L.push('Faturamento ' + R(c.RB) + ' · CV ' + R(c.CV) + ' · MC ' + R(c.MC) + ' · Fixos ' + R(c.CF) + ' · Res. operacional ' + R(c.RO) + ' · Juros ' + R(c.J) + ' · Lucro líquido ' + R(c.LG));
  L.push(''); L.push('*Indicadores*'); for (const x of Object.values(c.I)) L.push('- ' + x.nm + ': ' + x.f(x.v) + (x.st === 'n' ? '' : ' (' + STN[x.st] + ')'));
  L.push(''); L.push('*Dados informados*'); L.push('Melhor mês ' + R(n('melhor')) + ' · pior ' + R(n('pior')) + ' · a prazo ' + n('prazo') + '%'); L.push('Caixa ' + R(n('caixa')) + ' · aplic. ' + R(n('aplic')) + ' · receber ' + R(n('receber')) + ' · estoque ' + R(n('estoque')) + ' · fornecedores ' + R(n('fornec')) + ' · atraso ' + R(n('atraso')) + ' (' + (v.atrasoSt || '') + ')');
  S.debts.forEach((d, i) => L.push('Dívida ' + (i + 1) + ': ' + d.tipo + ' · saldo ' + R(num(d.saldo)) + ' · parcela ' + R(num(d.parc)) + ' · taxa ' + (d.taxa || '?') + '% a.m. · ' + (d.rest || '?') + ' parcelas'));
  L.push('Retiradas extras ' + R(n('retx')) + ' · paga contas pessoais: ' + (v.pfpj || '') + ' · conta separada: ' + (v.conta || ''));
  if (c.al.length) { L.push(''); L.push('*Alertas*'); c.al.forEach(a => L.push('- ' + a[0])); }
  if (w.length) { L.push(''); L.push('*Dados a conferir*'); w.forEach(x => L.push('- ' + x)); }
  return L.join('\n');
}
