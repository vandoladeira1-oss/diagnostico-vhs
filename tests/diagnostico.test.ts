import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/artefato.json';
import { calc, checks, sendText, EX, type Estado } from '@/lib/diagnostico';
import { payload } from '@/lib/prompt';

// fixtures/artefato.json foi gerado rodando o próprio docs/artefato-original.html no Chromium
// (ver tests/harness/). Se o port mudar qualquer fórmula, estes testes quebram.
type Fx = { input: Estado; calc: unknown; checks: string[]; payload: unknown; sendText: string };
const F = fixtures as unknown as Record<string, Fx>;

describe('calc() é idêntico ao artefato', () => {
  for (const [nome, fx] of Object.entries(F)) {
    it(nome, () => {
      const c = calc(fx.input);
      const I: Record<string, unknown> = {};
      for (const k in c.I) { const x = c.I[k]; I[k] = { v: x.v === Infinity ? 'Infinity' : x.v, st: x.st, txt: x.f(x.v) }; }
      const resto: Partial<typeof c> = { ...c };
      delete resto.I;
      expect(JSON.parse(JSON.stringify({ ...resto, I }))).toEqual(fx.calc);
      expect(checks(fx.input)).toEqual(fx.checks);
      expect(JSON.parse(JSON.stringify(payload(fx.input)))).toEqual(fx.payload);
      expect(sendText(fx.input)).toEqual(fx.sendText);
    });
  }

  it('dados de exemplo: score 30, Risco', () => {
    const c = calc(EX);
    expect(c.score).toBe(30);
    expect(c.cl).toBe('Risco');
  });
});
