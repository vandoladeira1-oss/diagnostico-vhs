/*
 * Validação e limpeza dos dados que chegam do navegador.
 * Usado no front (feedback imediato) e no servidor (valor oficial).
 */
import { ATRASO_ST, CONTA, DT, ORI, PFPJ, REG, SEG, STEPS, type Divida, type Estado } from './diagnostico';

/** WhatsApp normalizado: '55' + DDD + número (8 ou 9 dígitos). null se inválido. */
export function normalizarWhats(entrada: string | undefined): string | null {
  let d = String(entrada ?? '').replace(/\D/g, '');
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) return null;
  if (d.length !== 10 && d.length !== 11) return null;
  const ddd = +d.slice(0, 2);
  if (ddd < 11 || ddd > 99 || d[0] === '0' || d[1] === '0') return null;
  if (d.length === 11 && d[2] !== '9') return null; // celular de 9 dígitos começa com 9
  if (/^(\d)\1+$/.test(d.slice(2))) return null; // 99999999...
  return '55' + d;
}

export const emailValido = (e: string | undefined) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(e ?? '').trim());

const LIXO = /^(teste?s?|test|asdf\w*|qwer\w*|abc|xxx+|aaa+|nada|n\/a|na|sei l[aá]|\.+|-+|1234\w*)$/i;
/** Texto claramente de teste/brincadeira ("teste", "asdf", "aaaa", "123"). */
export function pareceLixo(t: string | undefined): boolean {
  const s = String(t ?? '').trim();
  if (!s) return false;
  if (LIXO.test(s)) return true;
  if (s.length >= 3 && /^(.)\1+$/.test(s.replace(/\s/g, ''))) return true; // "kkkk", "aaaa"
  if (/^\d+$/.test(s)) return true; // nome só com números
  return false;
}

/** Faturamento mensal acima disso é tratado como dado absurdo. */
export const FATURAMENTO_ABSURDO = 100_000_000;
/** Limite para qualquer valor em R$ (evita números gigantes que custam IA à toa). */
const MAX_VALOR = 10_000_000_000;

const CAMPOS_TEXTO = ['nome', 'resp', 'cnpj', 'ativ', 'cid', 'email', 'whats'];
const OPCOES: Record<string, string[]> = { seg: SEG, reg: REG, atrasoSt: ATRASO_ST, pfpj: PFPJ, conta: CONTA };
const CAMPOS_NUM = STEPS.flatMap(s => s.f ?? []).filter(f => f[2] === 'money' || f[2] === 'num' || f[2] === 'pct').map(f => f[0]);

export interface Limpeza { estado: Estado; erros: string[] }

/** Recebe qualquer JSON e devolve um Estado só com campos conhecidos e valores dentro de limites. */
export function limparEstado(bruto: unknown): Limpeza {
  const erros: string[] = [];
  const b = (bruto && typeof bruto === 'object' ? bruto : {}) as Record<string, unknown>;
  const vIn = (b.v && typeof b.v === 'object' ? b.v : {}) as Record<string, unknown>;
  const v: Estado['v'] = {};

  for (const k of CAMPOS_TEXTO) if (vIn[k] != null) v[k] = String(vIn[k]).slice(0, 160).trim();
  for (const [k, ops] of Object.entries(OPCOES)) {
    if (vIn[k] == null || vIn[k] === '') continue;
    const s = String(vIn[k]);
    if (ops.includes(s)) v[k] = s; else erros.push(`Opção inválida em ${k}`);
  }
  for (const k of CAMPOS_NUM) {
    if (vIn[k] == null || vIn[k] === '') continue;
    const s = String(vIn[k]).trim().slice(0, 30);
    const x = parseFloat(s.replace(',', '.'));
    if (!isFinite(x)) { erros.push(`Número inválido em ${k}`); continue; }
    if (x < 0) { erros.push(`Valor negativo em ${k}`); continue; }
    if (x > MAX_VALOR) { erros.push(`Valor fora do limite em ${k}`); continue; }
    if (k === 'prazo' && x > 100) { erros.push('Vendas a prazo acima de 100%'); continue; }
    v[k] = s;
  }

  const debts: Divida[] = [];
  const dIn = Array.isArray(b.debts) ? b.debts.slice(0, 20) : [];
  for (const d of dIn) {
    const o = (d && typeof d === 'object' ? d : {}) as Record<string, unknown>;
    const tipo = DT.includes(String(o.tipo)) ? String(o.tipo) : 'Empréstimo';
    const campo = (k: string) => {
      const s = String(o[k] ?? '').trim().slice(0, 30);
      if (s === '') return '';
      const x = parseFloat(s.replace(',', '.'));
      if (!isFinite(x) || x < 0 || x > MAX_VALOR) { erros.push(`Valor inválido na dívida (${k})`); return ''; }
      return s;
    };
    debts.push({ tipo, saldo: campo('saldo'), parc: campo('parc'), taxa: campo('taxa'), rest: campo('rest') });
  }

  const pIn = Array.isArray(b.pps) ? b.pps : [];
  const pps = Array.from({ length: 15 }, (_, i) => {
    const x = pIn[i];
    return typeof x === 'number' && Number.isInteger(x) && x >= 0 && x <= 3 ? x : null;
  });

  const ori: Record<string, string> = {};
  const oIn = (b.ori && typeof b.ori === 'object' ? b.ori : {}) as Record<string, unknown>;
  for (const k of ['1', '2', '3', '4', '5']) if (ORI.includes(String(oIn[k]))) ori[k] = String(oIn[k]);

  return { estado: { v, debts, pps, ori }, erros };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface Utm { source?: string; medium?: string; campaign?: string }
export function limparUtm(u: unknown): Utm {
  const o = (u && typeof u === 'object' ? u : {}) as Record<string, unknown>;
  const s = (x: unknown) => x == null ? undefined : String(x).replace(/[^\w\-.:]/g, '').slice(0, 80) || undefined;
  return { source: s(o.source), medium: s(o.medium), campaign: s(o.campaign) };
}
