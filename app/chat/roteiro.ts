/*
 * Roteiro da conversa: a ordem das perguntas, o que o consultor fala antes de cada uma
 * e em qual bloco (bolinha do stepper) cada pergunta entra.
 * Os campos e opções vêm de lib/diagnostico.ts (mesmos do artefato).
 */
import { ATRASO_ST, CONTA, D, P, PFPJ, PPS, R, REG, SEG, STEPS, type Campo, type Estado, type Resultado } from '@/lib/diagnostico';
import { emailValido, normalizarWhats } from '@/lib/validacao';

export const BLOCOS = ['Você', 'Empresa', 'Receitas', 'Custos variáveis', 'Despesas fixas', 'Caixa', 'Dívidas e retiradas', 'Gestão'];

export type Msgs = (S: Estado, c: Resultado) => string[];
export type Modo = 'text' | 'email' | 'tel' | 'int' | 'money' | 'pct';

interface Base { id: string; bloco: number; msgs: Msgs }
export interface PTexto extends Base { tipo: 'texto'; chave: string; rotulo: string; placeholder?: string; modo: Modo; opcional?: boolean; validar?: (v: string) => string | null }
export interface PChips extends Base { tipo: 'chips'; chave: string; opcoes: string[] }
export interface PCartao extends Base { tipo: 'cartao'; campos: Campo[]; ori?: number }
export interface PDividas extends Base { tipo: 'dividas' }
export interface PPps extends Base { tipo: 'pps'; i: number }
export type Pergunta = PTexto | PChips | PCartao | PDividas | PPps;

const campo = (k: string): Campo => {
  for (const s of STEPS) for (const f of s.f ?? []) if (f[0] === k) return f;
  throw new Error('campo ' + k);
};
const primeiroNome = (s: string | undefined) => String(s ?? '').trim().split(/\s+/)[0] || '';
const faltam = (bloco: number) => { const n = BLOCOS.length - bloco; return n === 1 ? 'Falta 1 bloco.' : `Faltam ${n} blocos.`; };

const obrig = (v: string) => v.trim() === '' ? 'Preciso dessa resposta para seguir.' : null;

export const PERGUNTAS: Pergunta[] = [
  // ---------- 0. Você ----------
  { id: 'resp', bloco: 0, tipo: 'texto', chave: 'resp', rotulo: 'Nome completo', placeholder: 'Seu nome', modo: 'text',
    msgs: () => ['Pra começar: como você se chama?'],
    validar: v => v.trim().length < 2 ? 'Digite seu nome.' : null },
  { id: 'whats', bloco: 0, tipo: 'texto', chave: 'whats', rotulo: 'WhatsApp com DDD', placeholder: '(99) 99999-9999', modo: 'tel',
    msgs: S => [`Prazer, ${primeiroNome(S.v.resp)}! Qual é o seu WhatsApp? É por ele que a gente fala sobre o resultado.`],
    validar: v => normalizarWhats(v) ? null : 'Confira o número: DDD + 8 ou 9 dígitos.' },
  { id: 'email', bloco: 0, tipo: 'texto', chave: 'email', rotulo: 'E-mail', placeholder: 'voce@empresa.com.br', modo: 'email',
    msgs: () => ['E o seu e-mail?'],
    validar: v => emailValido(v) ? null : 'Confira o e-mail.' },

  // ---------- 1. Empresa ----------
  { id: 'nome', bloco: 1, tipo: 'texto', chave: 'nome', rotulo: 'Nome da empresa', placeholder: 'Ex.: Padaria Sol', modo: 'text',
    msgs: () => ['Agora me conta da empresa. Qual é o nome dela?'], validar: obrig },
  { id: 'cnpj', bloco: 1, tipo: 'texto', chave: 'cnpj', rotulo: 'CNPJ (opcional)', placeholder: '00.000.000/0000-00', modo: 'text', opcional: true,
    msgs: () => ['Tem o CNPJ à mão? Se não tiver, pode pular.'] },
  { id: 'seg', bloco: 1, tipo: 'chips', chave: 'seg', opcoes: SEG, msgs: () => ['Em qual segmento ela atua?'] },
  { id: 'ativ', bloco: 1, tipo: 'texto', chave: 'ativ', rotulo: 'Atividade principal', placeholder: 'Ex.: loja de roupas femininas', modo: 'text',
    msgs: () => ['E qual é a atividade principal, em poucas palavras?'], validar: obrig },
  { id: 'reg', bloco: 1, tipo: 'chips', chave: 'reg', opcoes: REG, msgs: () => ['Qual é o regime tributário?'] },
  { id: 'anos', bloco: 1, tipo: 'texto', chave: 'anos', rotulo: 'Tempo de operação (anos)', placeholder: 'Ex.: 6', modo: 'int',
    msgs: () => ['Há quantos anos a empresa está funcionando?'], validar: obrig },
  { id: 'func', bloco: 1, tipo: 'texto', chave: 'func', rotulo: 'Funcionários registrados', placeholder: 'Ex.: 5', modo: 'int',
    msgs: () => ['Quantos funcionários registrados ela tem hoje? (Se não tiver, coloque 0.)'], validar: obrig },
  { id: 'socios', bloco: 1, tipo: 'texto', chave: 'socios', rotulo: 'Sócios que trabalham na empresa', placeholder: 'Ex.: 2', modo: 'int',
    msgs: () => ['E quantos sócios trabalham nela?'], validar: obrig },
  { id: 'cid', bloco: 1, tipo: 'texto', chave: 'cid', rotulo: 'Cidade/UF', placeholder: 'Ex.: Imperatriz/MA', modo: 'text',
    msgs: () => ['Em qual cidade fica?'], validar: obrig },
  { id: 'rb', bloco: 1, tipo: 'texto', chave: 'rb', rotulo: 'Faturamento bruto médio por mês', placeholder: '0', modo: 'money',
    msgs: () => ['Última da empresa: qual é o faturamento bruto médio por mês, considerando os últimos 12 meses?'], validar: obrig },

  // ---------- 2. Receitas ----------
  { id: 'receitas', bloco: 2, tipo: 'cartao', campos: ['melhor', 'pior', 'prazo', 'devol'].map(campo), ori: 1,
    msgs: () => ['Anotado! Daqui pra frente eu peço os números em blocos, sempre com a média mensal dos últimos 12 meses.', 'Primeiro, mais sobre as vendas 👇'] },

  // ---------- 3. Custos variáveis ----------
  { id: 'custos', bloco: 3, tipo: 'cartao', campos: ['imp', 'cmv', 'comis', 'taxas', 'fretes'].map(campo), ori: 2,
    msgs: () => ['Agora os custos que sobem e descem com as vendas, média por mês 👇'] },

  // ---------- 4. Despesas fixas ----------
  { id: 'fixas', bloco: 4, tipo: 'cartao', campos: ['folha', 'prolab', 'aluguel', 'util', 'contab', 'mkt', 'outras'].map(campo), ori: 3,
    msgs: (_S, c) => [
      ...(c.I.mc.v != null ? [`Boa! Já dá pra ver sua margem de contribuição: ${P(c.I.mc.v)} do faturamento. ${faltam(4)}`] : []),
      'Agora as despesas que existem mesmo sem vender, média por mês 👇',
    ] },

  // ---------- 5. Caixa ----------
  { id: 'caixa', bloco: 5, tipo: 'cartao', campos: ['caixa', 'aplic', 'receber', 'estoque', 'fornec', 'atraso', 'atrasoSt'].map(campo), ori: 4,
    msgs: (_S, c) => [
      c.ok ? `Pelos seus números, o resultado operacional fica em ${R(c.RO)} por mês${c.I.pe.v != null ? ` e o ponto de equilíbrio em ${R(c.I.pe.v)}` : ''}. ${faltam(5)}` : faltam(5),
      'Agora os saldos de hoje: dinheiro em caixa, a receber, estoque e contas a pagar 👇',
    ] },

  // ---------- 6. Dívidas e retiradas ----------
  { id: 'dividas', bloco: 6, tipo: 'dividas',
    msgs: (_S, c) => [
      ...(c.I.fol.v != null ? [`Com esse caixa, sua empresa tem ${D(c.I.fol.v)} de fôlego para as despesas fixas.`] : []),
      'Sua empresa tem alguma dívida hoje? Empréstimo, financiamento, cheque especial, cartão, parcelamento de impostos…',
    ] },
  { id: 'retx', bloco: 6, tipo: 'texto', chave: 'retx', rotulo: 'Retiradas além do pró-labore (por mês)', placeholder: '0', modo: 'money',
    msgs: () => ['Agora sobre o dinheiro da empresa e o dos sócios.', 'Quanto os sócios retiram por mês além do pró-labore? Se não retiram nada, coloque 0.'], validar: obrig },
  { id: 'pfpj', bloco: 6, tipo: 'chips', chave: 'pfpj', opcoes: PFPJ, msgs: () => ['A empresa paga contas pessoais dos sócios?'] },
  { id: 'conta', bloco: 6, tipo: 'chips', chave: 'conta', opcoes: CONTA, msgs: () => ['A conta bancária da empresa é separada da pessoal?'] },

  // ---------- 7. Gestão (PPS) ----------
  ...PPS.flatMap(([pilar, frases], p) => frases.map((frase, k): PPps => {
    const i = p * 5 + k;
    return {
      id: 'pps' + i, bloco: 7, tipo: 'pps', i,
      msgs: () => [
        ...(i === 0 ? ['Último bloco! São 15 afirmações rápidas sobre a rotina da empresa. Toque na opção que melhor descreve como é hoje.'] : []),
        `${pilar} · ${k + 1}/5\n${frase}`,
      ],
    };
  })),
];

/** Índice da pergunta que fecha o bloco de contato/perfil (dispara o lead parcial). */
export const FIM_PERFIL = PERGUNTAS.findIndex(p => p.id === 'rb');

export { ATRASO_ST };
