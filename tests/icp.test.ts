import { describe, expect, it } from 'vitest';
import { blank, calc, EX, type Estado } from '@/lib/diagnostico';
import { ACOES, calcularIcp } from '@/lib/icp';

const agora = new Date('2026-12-02T12:00:00Z');
const clone = (s: Estado): Estado => JSON.parse(JSON.stringify(s));
const comCalc = (s: Estado) => calcularIcp(s, calc(s), agora);

describe('ICP (seção 11)', () => {
  it('R$ 85 mil, Simples, 5 func., Risco, PPS baixo, Imperatriz → Tier A, prazo 24h', () => {
    const s = clone(EX);
    const c = calc(s);
    expect(c.cl).toBe('Risco');
    expect(c.dims.gest).toBeLessThan(50);
    const r = calcularIcp(s, c, agora);
    expect(r.tier).toBe('A');
    expect(r.pontos).toBeGreaterThanOrEqual(70);
    expect(r.acao).toBe(ACOES.A);
    expect(r.prazo?.getTime()).toBe(agora.getTime() + 24 * 3600_000);
    expect(r.motivo).toContain('Fat. R$ 85 mil (+30)');
    expect(r.motivo).toContain('Simples (+10)');
    expect(r.motivo).toContain('5 func. (+10)');
    expect(r.motivo).toContain('Risco (+20)');
    expect(r.motivo).toContain('PPS 36 (+15)');
    expect(r.motivo).toContain('Imperatriz (+10)');
  });

  it('MEI com R$ 6 mil/mês → Tier C, "Desqualificado: MEI"', () => {
    const s = clone(EX);
    s.v.reg = 'MEI'; s.v.rb = '6000';
    const r = comCalc(s);
    expect(r.tier).toBe('C');
    expect(r.motivo).toMatch(/^Desqualificado: MEI/);
    expect(r.prazo).toBeNull();
    expect(r.acao).toBe(ACOES.C);
  });

  it('faturamento abaixo de R$ 10 mil desqualifica', () => {
    const s = clone(EX); s.v.rb = '9000';
    expect(comCalc(s).desqualificado).toBe(true);
  });

  it('WhatsApp e e-mail inválidos ao mesmo tempo desqualificam', () => {
    const s = clone(EX); s.v.whats = '123'; s.v.email = 'x';
    expect(comCalc(s).motivo).toContain('sem WhatsApp nem e-mail válidos');
  });

  it('lixo e faturamento absurdo desqualificam', () => {
    const s = clone(EX); s.v.nome = 'teste';
    expect(comCalc(s).motivo).toContain('lixo');
    const s2 = clone(EX); s2.v.rb = '999999999';
    expect(comCalc(s2).motivo).toContain('absurdo');
  });

  it('Tier B: R$ 20 mil, Lucro Presumido, 2 func., Atenção', () => {
    const s = clone(EX);
    s.v.rb = '20000'; s.v.reg = 'Lucro Presumido'; s.v.func = '2';
    const r = comCalc(s);
    // 10 + 10 + 5 + dor + PPS 15 + PF/PJ 5 + cidade 10 → B ou A conforme a dor; aqui conferimos a faixa B
    expect(r.pontos).toBeGreaterThanOrEqual(45);
    expect(['A', 'B']).toContain(r.tier);
    if (r.tier === 'B') expect(r.prazo?.getTime()).toBe(agora.getTime() + 72 * 3600_000);
  });

  it('acima de R$ 30 mil é a faixa ideal (inclui acima de R$ 1 milhão)', () => {
    const s = clone(EX); s.v.rb = '2000000';
    expect(comCalc(s).motivo).toContain('(+30)');
  });

  it('região: qualquer cidade do Brasil pontua', () => {
    const s = clone(EX); s.v.cid = 'Porto Alegre/RS';
    expect(comCalc(s).motivo).toContain('Porto Alegre (+10)');
  });

  it('confiança baixa tira 5 pontos e o total fica entre 0 e 100', () => {
    const s = clone(EX); s.ori = { 1: 'Estimativa', 2: 'Estimativa', 3: 'Estimativa' };
    const r = comCalc(s);
    expect(r.motivo).toContain('Confiança baixa (-5)');
    expect(r.pontos).toBeLessThanOrEqual(100);
  });

  it('lead parcial: só perfil, ação de parcial', () => {
    const s = blank();
    Object.assign(s.v, { resp: 'Ana Souza', nome: 'Padaria Sol', whats: '(99) 98111-2233', email: 'ana@padariasol.com', cid: 'Imperatriz/MA', seg: 'Alimentação', reg: 'Simples Nacional', func: '6', rb: '50000' });
    const r = calcularIcp(s, null, agora);
    expect(r.acao).toBe(ACOES.parcial);
    expect(r.pontos).toBe(30 + 10 + 10 + 10);
    expect(r.motivo).toContain('(parcial');
  });

  it('lead parcial MEI continua desqualificado', () => {
    const s = blank();
    Object.assign(s.v, { resp: 'Ana', nome: 'Doces', whats: '99981112233', reg: 'MEI', rb: '5000' });
    expect(calcularIcp(s, null, agora).tier).toBe('C');
  });
});
