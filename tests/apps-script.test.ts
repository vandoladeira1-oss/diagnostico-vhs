import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { COLUNAS } from '@/lib/sheets';

// Roda apps-script/Code.gs com uma planilha falsa em memória.
function carregar() {
  const linhas: unknown[][] = [];
  const emails: string[] = [];
  const sheet = {
    getLastRow: () => linhas.length,
    getRange: (r: number, c: number, nr: number, nc: number) => ({
      getValues: () => linhas.slice(r - 1, r - 1 + nr).map(l => l.slice(c - 1, c - 1 + nc)),
      setValues: (v: unknown[][]) => { v.forEach((l, i) => { linhas[r - 1 + i] = [...l]; }); },
    }),
    appendRow: (l: unknown[]) => { linhas.push([...l]); },
  };
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, getUrl: () => 'https://docs.google.com/x' }), flush: () => {} },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: { createTextOutput: (s: string) => ({ setMimeType: () => JSON.parse(s) }), MimeType: { JSON: 'json' } },
    MailApp: { sendEmail: (to: string, assunto: string) => { emails.push(to + ' | ' + assunto); } },
    console,
  };
  const codigo = readFileSync('apps-script/Code.gs', 'utf8').replace("'COLE_AQUI_O_MESMO_VALOR_DE_SHEETS_WEBHOOK_TOKEN'", "'tk'");
  vm.createContext(ctx);
  vm.runInContext(codigo + '\n;globalThis.__api={doPost, CABECALHO};', ctx);
  const api = (ctx as unknown as { __api: { doPost: (e: unknown) => { ok: boolean }; CABECALHO: string[] } }).__api;
  linhas.push([...api.CABECALHO]);
  const post = (body: unknown) => api.doPost({ postData: { contents: JSON.stringify(body) } });
  return { linhas, emails, post, cabecalho: api.CABECALHO };
}

const linha = (id: string, funil: string, tier: string, status = 'Novo') =>
  COLUNAS.map(c => c === 'ID' ? id : c === 'Status do funil' ? funil : c === 'Tier ICP' ? tier : c === 'Status' ? status : c === 'Empresa' ? 'Padaria' : 'x');
const idx = (c: (typeof COLUNAS)[number]) => COLUNAS.indexOf(c);

describe('apps-script/Code.gs', () => {
  it('cabeçalho igual a COLUNAS de lib/sheets.ts', () => {
    expect(carregar().cabecalho).toEqual([...COLUNAS]);
  });

  it('token errado não grava', () => {
    const p = carregar();
    expect(p.post({ token: 'errado', linha: linha('1', 'Parcial', 'B') }).ok).toBe(false);
    expect(p.linhas).toHaveLength(1);
  });

  it('parcial depois completo atualiza a MESMA linha e preserva o Status editado pela equipe', () => {
    const p = carregar();
    p.post({ token: 'tk', linha: linha('abc', 'Parcial', 'B') });
    p.linhas[1][idx('Status')] = 'Contatado'; // equipe mexeu
    p.post({ token: 'tk', linha: linha('abc', 'Completo', 'A') });
    expect(p.linhas).toHaveLength(2);
    expect(p.linhas[1][idx('Status do funil')]).toBe('Completo');
    expect(p.linhas[1][idx('Status')]).toBe('Contatado');
    expect(p.emails).toHaveLength(1);
  });

  it('parcial atrasado não rebaixa um completo', () => {
    const p = carregar();
    p.post({ token: 'tk', linha: linha('abc', 'Completo', 'B') });
    p.post({ token: 'tk', linha: linha('abc', 'Parcial', 'C') });
    expect(p.linhas[1][idx('Status do funil')]).toBe('Completo');
  });

  it('IDs diferentes criam linhas diferentes; Tier A manda 1 e-mail', () => {
    const p = carregar();
    p.post({ token: 'tk', linha: linha('1', 'Completo', 'A') });
    p.post({ token: 'tk', linha: linha('2', 'Completo', 'C') });
    expect(p.linhas).toHaveLength(3);
    expect(p.emails).toEqual(['vandoladeira1@gmail.com | Lead Tier A: Padaria — contatar até x']);
  });

  it('linha com número errado de colunas é recusada', () => {
    const p = carregar();
    expect(p.post({ token: 'tk', linha: ['só', 'duas'] }).ok).toBe(false);
  });
});
