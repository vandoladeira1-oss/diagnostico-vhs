import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as diagnostico } from '@/app/api/diagnostico/route';
import { POST as parcial } from '@/app/api/lead-parcial/route';
import { EX, type Estado } from '@/lib/diagnostico';
import { COLUNAS, IA_FALHOU } from '@/lib/sheets';

const SHEETS = 'https://script.google.com/macros/s/teste/exec';
let enviados: { token: string; linha: (string | number)[] }[] = [];
const anthropicStatus = 401;
let ip = 0;

function lead(): Estado {
  const s: Estado = JSON.parse(JSON.stringify(EX));
  Object.assign(s.v, { nome: 'Padaria Sol', resp: 'Ana Souza', email: 'ana@padariasol.com', whats: '(99) 98111-2233' });
  return s;
}
const req = (url: string, body: unknown) => new Request('http://localhost' + url, {
  method: 'POST', body: JSON.stringify(body), headers: { 'x-forwarded-for': '10.0.0.' + (++ip) },
});
const col = (linha: (string | number)[], nome: (typeof COLUNAS)[number]) => linha[COLUNAS.indexOf(nome)];

beforeEach(() => {
  enviados = [];
  vi.stubEnv('SHEETS_WEBHOOK_URL', SHEETS);
  vi.stubEnv('SHEETS_WEBHOOK_TOKEN', 'segredo');
  vi.stubEnv('ANTHROPIC_API_KEY', '');
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url.startsWith(SHEETS)) {
      enviados.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ ok: true }));
    }
    if (url.includes('anthropic.com')) {
      return new Response(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }), { status: anthropicStatus, headers: { 'content-type': 'application/json' } });
    }
    throw new Error('fetch inesperado: ' + url);
  }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('/api/diagnostico', () => {
  it('um envio gera exatamente 1 linha, com o score recalculado no servidor', async () => {
    const s = lead();
    const r = await diagnostico(req('/api/diagnostico', { id: crypto.randomUUID(), estado: s, consentimento: true, utm: { source: 'instagram', campaign: 'dez' }, score: 99 }));
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j.score).toBe(30);
    expect(enviados).toHaveLength(1);
    const l = enviados[0].linha;
    expect(enviados[0].token).toBe('segredo');
    expect(l).toHaveLength(COLUNAS.length);
    expect(col(l, 'Status do funil')).toBe('Completo');
    expect(col(l, 'Tier ICP')).toBe('A');
    expect(col(l, 'Score')).toBe(30);
    expect(col(l, 'WhatsApp')).toBe("'5599981112233");
    expect(col(l, 'Link WhatsApp')).toBe('https://wa.me/5599981112233');
    expect(col(l, 'Origem (UTM)')).toBe('instagram/dez');
    expect(String(col(l, 'Consentimento LGPD'))).toMatch(/^Sim — \d\d\/\d\d\/\d{4}/);
    expect(col(l, 'Dono do contato')).toBe('Vando Ladeira');
    for (const c of COLUNAS) if (!['CNPJ'].includes(c)) expect(col(l, c), c).not.toBe('');
  });

  it('sem ANTHROPIC_API_KEY: modo sem IA, lead salvo', async () => {
    const r = await diagnostico(req('/api/diagnostico', { estado: lead(), consentimento: true }));
    const j = await r.json();
    expect(j.ia).toBe('sem-chave');
    expect(j.relatorio).toBeNull();
    expect(enviados).toHaveLength(1);
    expect(col(enviados[0].linha, 'Resumo da IA')).toBe(IA_FALHOU);
  });

  it('com chave inválida, o lead continua sendo salvo', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'sk-ant-invalida');
    const r = await diagnostico(req('/api/diagnostico', { estado: lead(), consentimento: true }));
    const j = await r.json();
    expect(r.status).toBe(200);
    expect(j.ia).toBe('falhou');
    expect(enviados).toHaveLength(1);
    expect(col(enviados[0].linha, 'Prioridades da IA')).toBe(IA_FALHOU);
  });

  it('sem consentimento não envia', async () => {
    const r = await diagnostico(req('/api/diagnostico', { estado: lead(), consentimento: false }));
    expect(r.status).toBe(400);
    expect(enviados).toHaveLength(0);
  });

  it('honeypot preenchido não grava nada', async () => {
    const r = await diagnostico(req('/api/diagnostico', { estado: lead(), consentimento: true, site: 'http://spam' }));
    expect(r.status).toBe(200);
    expect(enviados).toHaveLength(0);
  });

  it('dados de exemplo nunca vão para a planilha', async () => {
    const r = await diagnostico(req('/api/diagnostico', { estado: EX, consentimento: true }));
    expect(r.status).toBe(200);
    expect(enviados).toHaveLength(0);
  });

  it('campo obrigatório faltando, WhatsApp inválido ou número negativo → 400', async () => {
    const a = lead(); delete a.v.rb;
    const b = lead(); b.v.whats = '1234';
    const c = lead(); c.v.cmv = '-10';
    for (const s of [a, b, c]) {
      const r = await diagnostico(req('/api/diagnostico', { estado: s, consentimento: true }));
      expect(r.status).toBe(400);
    }
    expect(enviados).toHaveLength(0);
  });

  it('limite de 5 envios por hora por IP', async () => {
    const h = { 'x-forwarded-for': '9.9.9.9' };
    const mk = () => new Request('http://localhost/api/diagnostico', { method: 'POST', headers: h, body: JSON.stringify({ estado: lead(), consentimento: true }) });
    const status = [];
    for (let i = 0; i < 6; i++) status.push((await diagnostico(mk())).status);
    expect(status).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it('se a planilha falhar, responde ao visitante e loga o lead', async () => {
    vi.stubEnv('SHEETS_WEBHOOK_URL', 'https://script.google.com/macros/s/outra/exec');
    (fetch as unknown as ReturnType<typeof vi.fn>).mockImplementation(async () => new Response('<html>erro</html>', { status: 500 }));
    const r = await diagnostico(req('/api/diagnostico', { estado: lead(), consentimento: true }));
    expect(r.status).toBe(200);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('PLANILHA FALHOU'), expect.any(String), expect.stringContaining('Padaria Sol'));
  });
});

describe('/api/lead-parcial', () => {
  it('grava Parcial com o mesmo ID usado depois no completo', async () => {
    const id = crypto.randomUUID();
    const s = lead();
    const perfil: Estado = { v: { resp: s.v.resp, nome: s.v.nome, whats: s.v.whats, email: s.v.email, cid: s.v.cid, seg: s.v.seg, reg: s.v.reg, func: s.v.func, rb: s.v.rb }, debts: [], pps: [], ori: {} };
    const r1 = await parcial(req('/api/lead-parcial', { id, estado: perfil, avisoAceito: true }));
    expect(r1.status).toBe(200);
    await diagnostico(req('/api/diagnostico', { id, estado: s, consentimento: true }));
    expect(enviados.map(e => [e.linha[0], col(e.linha, 'Status do funil')])).toEqual([[id, 'Parcial'], [id, 'Completo']]);
    expect(col(enviados[0].linha, 'Ação')).toContain('Parcial');
  });

  it('exige ID válido e aviso aceito', async () => {
    expect((await parcial(req('/api/lead-parcial', { id: 'x', estado: lead(), avisoAceito: true }))).status).toBe(400);
    expect((await parcial(req('/api/lead-parcial', { id: crypto.randomUUID(), estado: lead() }))).status).toBe(400);
    expect(enviados).toHaveLength(0);
  });
});
