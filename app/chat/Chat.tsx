'use client';
/*
 * Formulário em formato de conversa.
 * O cálculo ao vivo (calc) roda aqui só para o microfeedback e o painel;
 * o valor oficial é recalculado no servidor em /api/diagnostico.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { blank, calc, checks, DT, EX, ORI, R, SCALE, sendText, type Campo, type Divida, type Estado } from '@/lib/diagnostico';
import { VHS } from '@/lib/config';
import type { Relatorio } from '@/lib/prompt';
import { BLOCOS, FIM_PERFIL, PERGUNTAS, type Modo, type Pergunta } from './roteiro';
import { Painel, RelatorioIa, Regua } from './Painel';
import s from './chat.module.css';

// ---------------- estado salvo (rascunho no localStorage) ----------------
type Fase = 'intro' | 'perguntas' | 'final' | 'enviando' | 'resultado' | 'exemplo';
interface RespostaApi { score: number; cl: string; relatorio: Relatorio | null; ia: string }
interface Rascunho {
  id: string;
  estado: Estado;
  passo: number;
  aviso: boolean;
  /** resposta à pergunta "tem dívida?" */
  temDivida: 'sim' | 'nao' | null;
  parcialEnviado: boolean;
  utm: { source?: string; medium?: string; campaign?: string };
  resultado: RespostaApi | null;
}
const CHAVE = 'vhs-diag-chat-v1';

function novoRascunho(): Rascunho {
  const q = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const utm = { source: q.get('utm_source') ?? undefined, medium: q.get('utm_medium') ?? undefined, campaign: q.get('utm_campaign') ?? undefined };
  return { id: crypto.randomUUID(), estado: blank(), passo: 0, aviso: false, temDivida: null, parcialEnviado: false, utm, resultado: null };
}
function lerRascunho(): Rascunho {
  try {
    const t = localStorage.getItem(CHAVE);
    if (t) {
      const r = JSON.parse(t) as Rascunho;
      if (r && r.id && r.estado && Array.isArray(r.estado.pps)) return r;
    }
  } catch { /* sem localStorage */ }
  return novoRascunho();
}

// ---------------- formatação de números digitados ----------------
const soDigitos = (t: string) => t.replace(/\D/g, '');
/** Texto digitado (com pontos e vírgula) → valor cru "85000" ou "85000.5" */
function lerDinheiro(t: string): string {
  const limpo = t.replace(/[^\d,]/g, '');
  const [i, ...resto] = limpo.split(',');
  const inteiro = i.replace(/^0+(?=\d)/, '').slice(0, 12);
  const dec = resto.join('').slice(0, 2);
  if (inteiro === '' && resto.length === 0) return '';
  return (inteiro || '0') + (resto.length ? '.' + dec : '');
}
/** valor cru → "85.000" / "85.000,5" */
function mostrarDinheiro(v: string | undefined): string {
  if (!v) return '';
  const [i, d] = v.split('.');
  return Number(i).toLocaleString('pt-BR') + (d !== undefined ? ',' + d : '');
}
function lerDecimal(t: string, max?: number): string {
  const limpo = t.replace(/[^\d,.]/g, '').replace('.', ',');
  const [i, ...resto] = limpo.split(',');
  let v = i.slice(0, 6) + (resto.length ? '.' + resto.join('').slice(0, 2) : '');
  if (max != null && parseFloat(v) > max) v = String(max);
  return v;
}
const mostrarDecimal = (v: string | undefined) => (v ?? '').replace('.', ',');
const fimLimpo = (v: string) => v.replace(/\.$/, '');

function entrada(modo: Modo | 'dec', t: string): string {
  if (modo === 'money') return lerDinheiro(t);
  if (modo === 'int') return soDigitos(t).slice(0, 6);
  if (modo === 'pct') return lerDecimal(t, 100);
  if (modo === 'dec') return lerDecimal(t);
  return t;
}
function exibir(modo: Modo | 'dec', v: string | undefined): string {
  if (modo === 'money') return mostrarDinheiro(v);
  if (modo === 'pct' || modo === 'dec') return mostrarDecimal(v);
  return v ?? '';
}
const modoDoCampo = (c: Campo): Modo => c[2] === 'money' ? 'money' : c[2] === 'pct' ? 'pct' : c[2] === 'num' ? 'int' : 'text';
const teclado = (m: Modo | 'dec') => m === 'money' || m === 'pct' || m === 'dec' ? 'decimal' : m === 'int' ? 'numeric' : m === 'tel' ? 'tel' : m === 'email' ? 'email' : 'text';

// ---------------- texto das respostas (balões da direita) ----------------
function textoResposta(p: Pergunta, S: Estado, temDivida: Rascunho['temDivida']): string {
  const v = S.v;
  switch (p.tipo) {
    case 'texto': {
      const x = v[p.chave];
      if (!x) return p.opcional ? 'Pular' : '—';
      if (p.modo === 'money') return R(parseFloat(x));
      if (p.modo === 'pct') return mostrarDecimal(x) + '%';
      return x;
    }
    case 'chips': return v[p.chave] ?? '—';
    case 'cartao': {
      const linhas = p.campos.map(c => {
        const x = v[c[0]];
        const val = c[2] === 'money' ? (x ? R(parseFloat(x)) : '—') : c[2] === 'pct' ? (x ? mostrarDecimal(x) + '%' : '—') : (x || '—');
        return `${c[1]}: ${val}`;
      });
      if (p.ori && S.ori[p.ori]) linhas.push(`Fonte: ${S.ori[p.ori]}`);
      return linhas.join('\n');
    }
    case 'dividas':
      if (temDivida !== 'sim' || S.debts.length === 0) return 'Não';
      return `Sim: ${S.debts.length} dívida${S.debts.length > 1 ? 's' : ''}\n` + S.debts.map(d => `${d.tipo} · saldo ${R(parseFloat(d.saldo) || 0)} · parcela ${R(parseFloat(d.parc) || 0)}`).join('\n');
    case 'pps': { const x = S.pps[p.i]; return x == null ? '—' : SCALE[x]; }
  }
}

// =====================================================================
export default function Chat({ whatsapp }: { whatsapp: string }) {
  const [rasc, setRasc] = useState<Rascunho>(lerRascunho);
  const [editando, setEditando] = useState<string | null>(null);
  const [verExemplo, setVerExemplo] = useState(false);
  const [consentimento, setConsentimento] = useState(false);
  const [hp, setHp] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const fimRef = useRef<HTMLDivElement>(null);

  const { estado, passo, aviso, resultado } = rasc;
  const c = useMemo(() => calc(estado), [estado]);
  const avisos = useMemo(() => checks(estado), [estado]);

  const fase: Fase = verExemplo ? 'exemplo' : resultado ? 'resultado' : enviando ? 'enviando' : !aviso ? 'intro' : passo < PERGUNTAS.length ? 'perguntas' : 'final';

  // salva o rascunho
  useEffect(() => { try { localStorage.setItem(CHAVE, JSON.stringify(rasc)); } catch { /* ignora */ } }, [rasc]);

  const atualizar = (f: (r: Rascunho) => Rascunho) => setRasc(r => f(r));
  const setV = (patch: Record<string, string>) => atualizar(r => ({ ...r, estado: { ...r.estado, v: { ...r.estado.v, ...patch } } }));

  // ---------- mensagens do consultor no momento atual + animação "digitando…" ----------
  const introMsgs = [
    `Oi! Aqui é da ${VHS.nome} 👋` + (VHS.provaSocial ? ' ' + VHS.provaSocial : ''),
    'Em uns 15 a 20 minutos você recebe o diagnóstico financeiro da sua empresa: score de 0 a 100, painel de indicadores, DRE gerencial e as 3 prioridades para atacar primeiro.',
    'Tenha à mão as médias mensais dos últimos 12 meses e os saldos de hoje. Usamos seus dados só para gerar o diagnóstico e falar com você sobre ele.',
  ];
  const finalMsgs = [
    'Pronto, terminamos as perguntas! 🎉',
    'Confira suas respostas acima (toque em qualquer uma para corrigir). Quando estiver tudo certo, é só gerar o diagnóstico.',
  ];
  const msgsAtuais: string[] = fase === 'intro' ? introMsgs : fase === 'perguntas' ? PERGUNTAS[passo].msgs(estado, c) : fase === 'final' ? finalMsgs : [];
  const chaveAnim = fase + ':' + passo;
  const [anim, setAnim] = useState<{ chave: string; n: number }>({ chave: '', n: 0 });
  const revelados = anim.chave === chaveAnim ? anim.n : 0;
  const total = msgsAtuais.length;
  const digitando = (fase === 'intro' || fase === 'perguntas' || fase === 'final') && revelados < total;

  useEffect(() => {
    if (revelados >= total) return;
    const rapido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const atraso = rapido ? 120 : revelados === 0 ? 650 : 850;
    const t = setTimeout(() => setAnim({ chave: chaveAnim, n: revelados + 1 }), atraso);
    return () => clearTimeout(t);
  }, [chaveAnim, revelados, total]);

  // rolar para o fim quando algo novo aparece
  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [revelados, passo, fase, editando, erroEnvio]);

  // ---------- navegação ----------
  function avancar(r: Rascunho): Rascunho {
    return { ...r, passo: r.passo + 1 };
  }
  function responder(patch: Record<string, string>) {
    atualizar(r => avancar({ ...r, estado: { ...r.estado, v: { ...r.estado.v, ...patch } } }));
  }
  // lead parcial: quando o bloco de perfil termina
  useEffect(() => {
    if (!rasc.aviso || rasc.parcialEnviado || rasc.passo <= FIM_PERFIL || rasc.resultado) return;
    const v = rasc.estado.v;
    const perfil: Estado = { v: { resp: v.resp, whats: v.whats, email: v.email, nome: v.nome, cnpj: v.cnpj, seg: v.seg, ativ: v.ativ, reg: v.reg, anos: v.anos, func: v.func, socios: v.socios, cid: v.cid, rb: v.rb }, debts: [], pps: [], ori: {} };
    let vivo = true;
    fetch('/api/lead-parcial', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rasc.id, estado: perfil, avisoAceito: true, utm: rasc.utm, site: hp }) })
      .then(res => { if (res.ok && vivo) setRasc(r => ({ ...r, parcialEnviado: true })); })
      .catch(() => { /* tenta de novo no próximo passo */ });
    return () => { vivo = false; };
  }, [rasc.aviso, rasc.parcialEnviado, rasc.passo, rasc.resultado, rasc.id, rasc.estado.v, rasc.utm, hp]);

  async function gerar() {
    setErroEnvio(null);
    setEnviando(true);
    try {
      const res = await fetch('/api/diagnostico', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: rasc.id, estado, consentimento, utm: rasc.utm, site: hp }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok) {
        const campo = Array.isArray(j.campos) ? PERGUNTAS.find(p => j.campos.some((k: string) => ('chave' in p && p.chave === k) || (p.tipo === 'cartao' && p.campos.some(cc => cc[0] === k)) || (p.tipo === 'pps' && 'pps' + p.i === k))) : undefined;
        if (campo) setEditando(campo.id);
        setErroEnvio((j.erro as string) || 'Não consegui enviar agora. Confira sua internet e tente de novo.');
        return;
      }
      atualizar(r => ({ ...r, resultado: { score: j.score, cl: j.cl, relatorio: j.relatorio, ia: j.ia } }));
    } catch {
      setErroEnvio('Não consegui enviar agora. Confira sua internet e tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  function recomecar() {
    if (!window.confirm('Apagar as respostas e começar um diagnóstico novo?')) return;
    const n = novoRascunho();
    setRasc(n); setEditando(null); setConsentimento(false); setErroEnvio(null); setVerExemplo(false);
  }

  // ---------- stepper ----------
  const blocoAtual = fase === 'perguntas' ? PERGUNTAS[passo].bloco : fase === 'intro' ? -1 : BLOCOS.length;
  const contador = Math.max(1, Math.min(BLOCOS.length, blocoAtual + 1));

  const podeEditar = fase === 'perguntas' || fase === 'final';
  const consultor = (k: string, texto: ReactNode) => <Balao key={k} lado="vhs">{texto}</Balao>;

  // ---------- render da conversa ----------
  const itens: ReactNode[] = [];
  const introVisiveis = fase === 'intro' ? revelados : introMsgs.length;
  introMsgs.slice(0, introVisiveis).forEach((m, i) => itens.push(consultor('i' + i, i === 2 ? <>{m} <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a></> : m)));

  if (fase === 'intro' && !digitando) {
    itens.push(
      <div key="comecar" className={s.acoes}>
        <button className={s.btnPrim} onClick={() => atualizar(r => ({ ...r, aviso: true }))}>Bora começar</button>
        <button className={s.lnk} onClick={() => setVerExemplo(true)}>Ver um exemplo pronto</button>
      </div>,
    );
  }

  if (aviso && fase !== 'exemplo') {
    itens.push(<Balao key="ok" lado="eu">Bora começar</Balao>);
    const ate = Math.min(passo, PERGUNTAS.length);
    for (let i = 0; i < ate; i++) {
      const p = PERGUNTAS[i];
      p.msgs(estado, c).forEach((m, k) => itens.push(consultor(p.id + 'm' + k, m)));
      if (editando === p.id) {
        itens.push(<div key={p.id + 'ed'} className={s.editor}>
          <Entrada p={p} rasc={rasc} setRasc={setRasc} onOk={patch => { if (patch) setV(patch); setEditando(null); }} />
          <button className={s.lnk} onClick={() => setEditando(null)}>Cancelar</button>
        </div>);
      } else {
        itens.push(<Balao key={p.id + 'r'} lado="eu" onClick={podeEditar ? () => setEditando(p.id) : undefined}>{textoResposta(p, estado, rasc.temDivida)}</Balao>);
      }
    }
    if (fase === 'perguntas') {
      const p = PERGUNTAS[passo];
      msgsAtuais.slice(0, revelados).forEach((m, k) => itens.push(consultor(p.id + 'm' + k, m)));
      if (!digitando && !editando) itens.push(<div key={p.id + 'in'} className={s.entradaAtual}><Entrada p={p} rasc={rasc} setRasc={setRasc} onOk={patch => patch ? responder(patch) : atualizar(avancar)} /></div>);
    }
    if (fase === 'final' || fase === 'enviando' || fase === 'resultado') {
      const vis = fase === 'final' ? revelados : finalMsgs.length;
      finalMsgs.slice(0, vis).forEach((m, k) => itens.push(consultor('f' + k, m)));
      if (fase === 'final' && !digitando) {
        itens.push(
          <div key="enviar" className={s.cartao}>
            <label className={s.consent}>
              <input type="checkbox" checked={consentimento} onChange={e => setConsentimento(e.target.checked)} />
              <span>Autorizo a {VHS.nome} a usar os dados informados para gerar meu diagnóstico e entrar em contato comigo sobre ele. <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a></span>
            </label>
            <div className={s.hp} aria-hidden="true">
              <label>Site <input name="site" tabIndex={-1} autoComplete="off" value={hp} onChange={e => setHp(e.target.value)} /></label>
            </div>
            <button className={s.btnPrim} disabled={!consentimento || !!editando} onClick={gerar}>Gerar meu diagnóstico completo</button>
            {!consentimento && <p className={s.hint}>Marque a autorização para continuar.</p>}
          </div>,
        );
        if (erroEnvio) itens.push(consultor('erro', erroEnvio));
      }
      if (fase === 'enviando' || fase === 'resultado') itens.push(<Balao key="eu-gerar" lado="eu">Gerar meu diagnóstico completo</Balao>);
      if (fase === 'enviando') itens.push(consultor('gerando', 'Gerando seu diagnóstico… isso leva uns 20 segundos.'));
    }
  }

  if (fase === 'resultado' && resultado) {
    const primeiro = (estado.v.resp ?? '').split(' ')[0];
    const agendar = `Olá! Sou ${estado.v.resp ?? ''}, da ${estado.v.nome ?? ''}. Acabei de fazer o diagnóstico financeiro (score ${resultado.score}, ${resultado.cl}) e quero agendar a reunião de devolutiva gratuita.`;
    itens.push(consultor('res0', `${primeiro ? primeiro + ', aqui' : 'Aqui'} está o diagnóstico da ${estado.v.nome || 'sua empresa'} 👇`));
    itens.push(<div key="regua" className={s.cartaoLargo}><Regua score={resultado.score} cl={resultado.cl} /></div>);
    if (resultado.relatorio) {
      itens.push(<div key="rel" className={s.cartaoLargo}><RelatorioIa r={resultado.relatorio} /></div>);
    } else {
      itens.push(consultor('semia', 'Seu relatório com a análise e as prioridades será enviado pela equipe da VHS. Enquanto isso, o painel completo está aqui embaixo.'));
    }
    itens.push(<div key="painel" className={s.cartaoLargo}><Painel c={c} avisos={avisos} estado={estado} /></div>);
    itens.push(consultor('cta', 'O plano de ação 30/60/90 dias, com o passo a passo para cada prioridade, é apresentado na reunião de devolutiva gratuita com a VHS. Quer agendar?'));
    itens.push(
      <div key="ctas" className={s.acoes}>
        <a className={s.btnPrim} href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(agendar)}`} target="_blank" rel="noopener">Agendar minha devolutiva gratuita</a>
        <a className={s.btnSec} href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(sendText(estado))}`} target="_blank" rel="noopener">Enviar pelo WhatsApp para a VHS</a>
      </div>,
    );
    itens.push(<p key="lim" className={s.limites}>Este diagnóstico é uma leitura gerencial feita com dados informados por você, sem conferência de documentos. Não é auditoria, laudo contábil nem parecer tributário. WhatsApp da VHS: {VHS.whatsappExibicao}</p>);
    itens.push(<div key="novo" className={s.acoes}><button className={s.lnk} onClick={recomecar}>Fazer um novo diagnóstico</button></div>);
  }

  if (fase === 'exemplo') {
    const ce = calc(EX);
    itens.push(<Balao key="ex-eu" lado="eu">Ver um exemplo pronto</Balao>);
    itens.push(consultor('ex0', 'Este é o resultado de uma empresa fictícia (Loja Modelo), só para você ver como fica. Nada disso é enviado.'));
    itens.push(<div key="ex1" className={s.cartaoLargo}><Regua score={ce.score} cl={ce.cl} /></div>);
    itens.push(<div key="ex2" className={s.cartaoLargo}><Painel c={ce} avisos={checks(EX)} estado={EX} /></div>);
    itens.push(<div key="ex3" className={s.acoes}><button className={s.btnPrim} onClick={() => { setVerExemplo(false); atualizar(r => ({ ...r, aviso: true })); }}>Começar o meu diagnóstico</button></div>);
  }

  if (digitando || fase === 'enviando') itens.push(<Digitando key="dig" />);

  return (
    <div className={s.app}>
      <header className={s.topo}>
        <div className={s.logo}>
          {VHS.logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={VHS.logo} alt={VHS.nomeCurto} height={28} />
            : <><b>{VHS.nomeCurto}</b><span>Diagnóstico financeiro</span></>}
        </div>
        <ol className={s.stepper} aria-label="Etapas">
          {BLOCOS.map((b, i) => (
            <li key={b} className={i < blocoAtual ? s.feito : i === blocoAtual ? s.atual : undefined} title={b} aria-current={i === blocoAtual ? 'step' : undefined}>
              <span className={s.sr}>{b}</span>
            </li>
          ))}
        </ol>
        <div className={s.contador}>{blocoAtual < 0 ? '' : `${contador} de ${BLOCOS.length}`}</div>
      </header>

      <main className={s.conversa} aria-live="polite">
        {itens}
        <div ref={fimRef} className={s.fim} />
      </main>

      <footer className={s.rodape}>
        Ao continuar, você concorda com a <a href="/privacidade" target="_blank" rel="noopener">Política de Privacidade</a>.
        {aviso && !resultado && <> · <button className={s.lnkPeq} onClick={recomecar}>Recomeçar</button></>}
      </footer>
    </div>
  );
}

// =====================================================================
function Balao({ lado, children, onClick }: { lado: 'vhs' | 'eu'; children: ReactNode; onClick?: () => void }) {
  if (lado === 'vhs') {
    return (
      <div className={s.linhaVhs}>
        <Avatar />
        <div className={s.balaoVhs}>{children}</div>
      </div>
    );
  }
  return (
    <div className={s.linhaEu}>
      {onClick
        ? <button className={`${s.balaoEu} ${s.editavel}`} onClick={onClick} title="Toque para corrigir">{children}<span className={s.lapis} aria-hidden="true">✎</span><span className={s.sr}> (corrigir)</span></button>
        : <div className={s.balaoEu}>{children}</div>}
    </div>
  );
}

function Avatar() {
  return VHS.consultor.foto
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={s.avatar} src={VHS.consultor.foto} alt={VHS.consultor.nome} width={36} height={36} />
    : <span className={s.avatar} aria-hidden="true">{VHS.nomeCurto.slice(0, 1)}</span>;
}

function Digitando() {
  return (
    <div className={s.linhaVhs}>
      <Avatar />
      <div className={`${s.balaoVhs} ${s.digitando}`} aria-label="digitando"><i /><i /><i /></div>
    </div>
  );
}

// ---------------- entradas ----------------
interface EntradaProps { p: Pergunta; rasc: Rascunho; setRasc: (f: (r: Rascunho) => Rascunho) => void; onOk: (patch?: Record<string, string>) => void }

function Entrada({ p, rasc, setRasc, onOk }: EntradaProps) {
  const S = rasc.estado;
  switch (p.tipo) {
    case 'texto': return <CampoTexto key={p.id} rotulo={p.rotulo} placeholder={p.placeholder} modo={p.modo} inicial={S.v[p.chave] ?? ''} opcional={p.opcional} validar={p.validar} onOk={v => onOk({ [p.chave]: v })} />;
    case 'chips': return <Chips opcoes={p.opcoes} valor={S.v[p.chave]} onEscolha={v => onOk({ [p.chave]: v })} />;
    case 'pps': return <Chips opcoes={SCALE} valor={S.pps[p.i] == null ? undefined : SCALE[S.pps[p.i] as number]} quatro onEscolha={v => {
      const n = SCALE.indexOf(v);
      setRasc(r => ({ ...r, estado: { ...r.estado, pps: r.estado.pps.map((x, j) => j === p.i ? n : x) } }));
      onOk();
    }} />;
    case 'cartao': return <Cartao key={p.id} campos={p.campos} ori={p.ori} S={S} onOk={(patch, ori) => {
      if (p.ori && ori) setRasc(r => ({ ...r, estado: { ...r.estado, ori: { ...r.estado.ori, [String(p.ori)]: ori } } }));
      onOk(patch);
    }} />;
    case 'dividas': return <Dividas S={S} resp={rasc.temDivida} onOk={(resp, debts, ori) => {
      setRasc(r => ({ ...r, temDivida: resp, estado: { ...r.estado, debts, ori: ori ? { ...r.estado.ori, '5': ori } : r.estado.ori } }));
      onOk();
    }} />;
  }
}

function CampoTexto({ rotulo, placeholder, modo, inicial, opcional, validar, onOk }: { rotulo: string; placeholder?: string; modo: Modo; inicial: string; opcional?: boolean; validar?: (v: string) => string | null; onOk: (v: string) => void }) {
  const [val, setVal] = useState(inicial);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = () => {
    const v = modo === 'text' || modo === 'email' || modo === 'tel' ? val.trim() : fimLimpo(val);
    const e = validar?.(v) ?? null;
    if (e) { setErro(e); return; }
    onOk(v);
  };
  return (
    <form className={s.composer} onSubmit={e => { e.preventDefault(); enviar(); }}>
      <label className={s.rotulo} htmlFor="campo-atual">{rotulo}</label>
      <div className={s.linhaCampo}>
        {modo === 'money' && <span className={s.prefixo}>R$</span>}
        <input
          id="campo-atual" autoFocus
          type={modo === 'email' ? 'email' : modo === 'tel' ? 'tel' : 'text'}
          inputMode={teclado(modo)}
          autoComplete={modo === 'email' ? 'email' : modo === 'tel' ? 'tel' : 'off'}
          placeholder={placeholder}
          value={exibir(modo, val)}
          onChange={e => { setVal(entrada(modo, e.target.value)); setErro(null); }}
          aria-invalid={!!erro}
        />
        {modo === 'pct' && <span className={s.sufixo}>%</span>}
        <button type="submit" className={s.enviar} aria-label="Enviar resposta">↑</button>
      </div>
      {erro && <p className={s.erro} role="alert">{erro}</p>}
      {opcional && <button type="button" className={s.lnk} onClick={() => onOk('')}>Pular</button>}
    </form>
  );
}

function Chips({ opcoes, valor, onEscolha, quatro }: { opcoes: string[]; valor?: string; onEscolha: (v: string) => void; quatro?: boolean }) {
  return (
    <div className={`${s.chips} ${quatro ? s.chips4 : ''}`} role="group">
      {opcoes.map(o => <button key={o} type="button" className={`${s.chip} ${o === valor ? s.chipOn : ''}`} onClick={() => onEscolha(o)}>{o}</button>)}
    </div>
  );
}

function CampoCartao({ id, rotulo, modo, valor, obrigatorio, erro, onChange }: { id: string; rotulo: string; modo: Modo | 'dec'; valor: string; obrigatorio?: boolean; erro?: boolean; onChange: (v: string) => void }) {
  return (
    <div className={`${s.campo} ${erro ? s.campoErro : ''}`}>
      <label htmlFor={id}>{rotulo}{obrigatorio && <i aria-hidden="true"> *</i>}</label>
      <div className={s.linhaCampo}>
        {modo === 'money' && <span className={s.prefixo}>R$</span>}
        <input id={id} type="text" inputMode={teclado(modo)} value={exibir(modo, valor)} onChange={e => onChange(entrada(modo, e.target.value))} placeholder={modo === 'money' ? '0' : ''} />
        {modo === 'pct' && <span className={s.sufixo}>%</span>}
      </div>
    </div>
  );
}

function Origem({ valor, onChange }: { valor?: string; onChange: (v: string) => void }) {
  return (
    <div className={s.origem}>
      <p className={s.rotulo}>De onde vêm esses números?</p>
      <Chips opcoes={ORI} valor={valor} onEscolha={onChange} />
    </div>
  );
}

function Cartao({ campos, ori, S, onOk }: { campos: Campo[]; ori?: number; S: Estado; onOk: (patch: Record<string, string>, ori?: string) => void }) {
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(campos.map(c => [c[0], S.v[c[0]] ?? (c[0] === 'atrasoSt' ? 'Sem atraso' : '')])));
  const [o, setO] = useState<string | undefined>(ori ? S.ori[ori] : undefined);
  const [faltando, setFaltando] = useState<string[]>([]);
  const pronto = () => {
    const f = campos.filter(c => c[3] && String(vals[c[0]] ?? '').trim() === '').map(c => c[0]);
    if (f.length) { setFaltando(f); return; }
    const patch: Record<string, string> = {};
    for (const c of campos) patch[c[0]] = fimLimpo(vals[c[0]] ?? '');
    onOk(patch, o);
  };
  return (
    <div className={s.cartao}>
      {campos.map(c => c[2] === 'sel'
        ? <div key={c[0]} className={s.campo}><label>{c[1]}</label><Chips opcoes={c[4] ?? []} valor={vals[c[0]]} onEscolha={v => setVals(x => ({ ...x, [c[0]]: v }))} /></div>
        : <CampoCartao key={c[0]} id={'c-' + c[0]} rotulo={c[1]} modo={modoDoCampo(c)} valor={vals[c[0]] ?? ''} obrigatorio={!!c[3]} erro={faltando.includes(c[0])}
            onChange={v => { setVals(x => ({ ...x, [c[0]]: v })); setFaltando(f => f.filter(k => k !== c[0])); }} />)}
      {ori && <Origem valor={o} onChange={setO} />}
      {faltando.length > 0 && <p className={s.erro} role="alert">Preencha os campos marcados (se for zero, coloque 0).</p>}
      <button type="button" className={s.btnPrim} onClick={pronto}>Pronto</button>
    </div>
  );
}

function Dividas({ S, resp, onOk }: { S: Estado; resp: Rascunho['temDivida']; onOk: (resp: 'sim' | 'nao', debts: Divida[], ori?: string) => void }) {
  const [tem, setTem] = useState<'sim' | 'nao' | null>(resp === 'sim' && S.debts.length ? 'sim' : null);
  const [lista, setLista] = useState<Divida[]>(() => S.debts.length ? S.debts.map(d => ({ ...d })) : [{ tipo: 'Empréstimo', saldo: '', parc: '', taxa: '', rest: '' }]);
  const [o, setO] = useState<string | undefined>(S.ori['5']);
  const [erro, setErro] = useState(false);
  if (tem !== 'sim') {
    return <Chips opcoes={['Não', 'Sim']} onEscolha={v => v === 'Não' ? onOk('nao', []) : setTem('sim')} />;
  }
  const muda = (i: number, k: keyof Divida, v: string) => { setLista(l => l.map((d, j) => j === i ? { ...d, [k]: v } : d)); setErro(false); };
  const pronto = () => {
    const validas = lista.filter(d => d.saldo !== '' || d.parc !== '');
    if (!validas.length) { setErro(true); return; }
    onOk('sim', validas.map(d => ({ ...d, saldo: fimLimpo(d.saldo), parc: fimLimpo(d.parc), taxa: fimLimpo(d.taxa) })), o);
  };
  return (
    <div className={s.cartao}>
      {lista.map((d, i) => (
        <fieldset key={i} className={s.divida}>
          <legend>Dívida {i + 1}</legend>
          <div className={s.campo}><label>Tipo</label><Chips opcoes={DT} valor={d.tipo} onEscolha={v => muda(i, 'tipo', v)} /></div>
          <CampoCartao id={`d${i}s`} rotulo="Saldo devedor" modo="money" valor={d.saldo} onChange={v => muda(i, 'saldo', v)} />
          <CampoCartao id={`d${i}p`} rotulo="Parcela mensal" modo="money" valor={d.parc} onChange={v => muda(i, 'parc', v)} />
          <CampoCartao id={`d${i}t`} rotulo="Taxa de juros (% a.m.) — se não souber, deixe em branco" modo="dec" valor={d.taxa} onChange={v => muda(i, 'taxa', v)} />
          <CampoCartao id={`d${i}r`} rotulo="Parcelas restantes" modo="int" valor={d.rest} onChange={v => muda(i, 'rest', v)} />
          {lista.length > 1 && <button type="button" className={s.lnk} onClick={() => setLista(l => l.filter((_, j) => j !== i))}>Remover esta dívida</button>}
        </fieldset>
      ))}
      <button type="button" className={s.btnSec} onClick={() => setLista(l => [...l, { tipo: 'Empréstimo', saldo: '', parc: '', taxa: '', rest: '' }])}>Tem mais alguma? Adicionar dívida</button>
      <Origem valor={o} onChange={setO} />
      {erro && <p className={s.erro} role="alert">Informe pelo menos o saldo ou a parcela de uma dívida.</p>}
      <div className={s.acoes}>
        <button type="button" className={s.btnPrim} onClick={pronto}>Pronto</button>
        <button type="button" className={s.lnk} onClick={() => onOk('nao', [])}>Na verdade, não tem dívida</button>
      </div>
    </div>
  );
}
