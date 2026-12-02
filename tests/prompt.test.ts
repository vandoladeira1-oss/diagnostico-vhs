import { describe, expect, it } from 'vitest';
import { EX } from '@/lib/diagnostico';
import { parseRelatorio, payload, promptCompleto, RULES } from '@/lib/prompt';

const ok = { resumo: 'Sua empresa vende bem.', achados: ['a', 'b', 'c'], dimensoes: { rentabilidade: 'r', caixa: 'c', endividamento: 'e', gestao: 'g' }, riscos: ['x'], prioridades: [{ titulo: 't', indicador: 'i', porque: 'p' }] };

describe('parse da resposta da IA', () => {
  it('JSON puro', () => expect(parseRelatorio(JSON.stringify(ok))).toEqual(ok));
  it('JSON em bloco ```json', () => expect(parseRelatorio('```json\n' + JSON.stringify(ok) + '\n```')).toEqual(ok));
  it('texto em volta, com chaves dentro de strings', () => {
    const o = { ...ok, resumo: 'Use {chaves} e "aspas" sem quebrar.' };
    expect(parseRelatorio('Aqui está:\n' + JSON.stringify(o) + '\nFim {lixo}')?.resumo).toBe(o.resumo);
  });
  it('máximo 3 prioridades', () => {
    const o = { ...ok, prioridades: Array(5).fill(ok.prioridades[0]) };
    expect(parseRelatorio(JSON.stringify(o))?.prioridades).toHaveLength(3);
  });
  it('sem JSON ou sem resumo → null', () => {
    expect(parseRelatorio('desculpe, não consigo')).toBeNull();
    expect(parseRelatorio('{"achados":[]}')).toBeNull();
    expect(parseRelatorio('{"resumo": "corta')).toBeNull();
  });
  it('campos faltando viram vazios', () => {
    expect(parseRelatorio('{"resumo":"ok"}')).toEqual({ resumo: 'ok', achados: [], dimensoes: { rentabilidade: undefined, caixa: undefined, endividamento: undefined, gestao: undefined }, riscos: [], prioridades: [] });
  });
});

describe('payload da IA', () => {
  it('não envia nome, CNPJ, e-mail, WhatsApp nem cidade', () => {
    const txt = JSON.stringify(payload(EX));
    for (const k of ['nome', 'resp', 'cnpj', 'email', 'whats', 'cid'] as const) {
      const val = EX.v[k];
      if (val) expect(txt).not.toContain(val);
    }
  });
  it('prompt = RULES + JSON', () => expect(promptCompleto(EX).startsWith(RULES)).toBe(true));
});
