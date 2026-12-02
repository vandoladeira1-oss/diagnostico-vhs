import { describe, expect, it } from 'vitest';
import { EX } from '@/lib/diagnostico';
import { emailValido, limparEstado, normalizarWhats, pareceLixo } from '@/lib/validacao';

describe('WhatsApp', () => {
  it.each([
    ['(99) 98505-1553', '5599985051553'],
    ['99985051553', '5599985051553'],
    ['+55 99 98505-1553', '5599985051553'],
    ['(11) 3333-4444', '551133334444'],
  ])('%s → %s', (a, b) => expect(normalizarWhats(a)).toBe(b));
  it.each(['123', '(99) 8505-155', '(01) 98505-1553', '(99) 88505-1553', '(99) 99999-9999', ''])('%s inválido', a => expect(normalizarWhats(a)).toBeNull());
});

it('e-mail', () => {
  expect(emailValido('a@b.com')).toBe(true);
  expect(emailValido('a@b')).toBe(false);
  expect(emailValido('a b@c.com')).toBe(false);
});

it('lixo', () => {
  for (const s of ['teste', 'asdf', 'aaaa', 'kkkk', '123']) expect(pareceLixo(s)).toBe(true);
  for (const s of ['Padaria Sol', 'Ana', 'Loja 123']) expect(pareceLixo(s)).toBe(false);
});

describe('limparEstado', () => {
  it('mantém o exemplo intacto', () => {
    const { estado, erros } = limparEstado(EX);
    expect(erros).toEqual([]);
    expect(estado).toEqual(EX);
  });
  it('rejeita negativos, opções inventadas e campos desconhecidos', () => {
    const { estado, erros } = limparEstado({ v: { rb: '-5', reg: 'Hacker', foo: 'bar', nome: 'x'.repeat(500) }, pps: [9, 2, 'a'], debts: [{ tipo: 'X', saldo: 'abc' }], ori: { 1: 'Outra', 2: 'Estimativa' } });
    expect(erros.length).toBeGreaterThanOrEqual(3);
    expect(estado.v.rb).toBeUndefined();
    expect(estado.v.reg).toBeUndefined();
    expect(estado.v.foo).toBeUndefined();
    expect(estado.v.nome).toHaveLength(160);
    expect(estado.pps.slice(0, 3)).toEqual([null, 2, null]);
    expect(estado.debts[0].tipo).toBe('Empréstimo');
    expect(estado.ori).toEqual({ 2: 'Estimativa' });
  });
});
