'use client';
/* Painel de resultado: mesmo conteúdo de result() do artefato, em React. */
import { P, PPS, R, STN, type Estado, type Resultado } from '@/lib/diagnostico';
import type { Relatorio } from '@/lib/prompt';
import s from './chat.module.css';

export function Regua({ score, cl }: { score: number; cl: string }) {
  return (
    <div className={s.regua}>
      <div className={s.reguaTopo}>
        <span className={s.scoreNum}>{score}</span>
        <span className={s.scoreCl}>{cl}</span>
      </div>
      <div className={s.escala} role="img" aria-label={`Score ${score} de 100, ${cl}`}>
        <div /><div /><div /><div />
        <span className={s.ponteiro} style={{ left: Math.max(0, Math.min(100, score)) + '%' }} />
      </div>
      <div className={s.ticks}><span>Crítico</span><span>Risco</span><span>Atenção</span><span>Saudável</span></div>
    </div>
  );
}

export function RelatorioIa({ r }: { r: Relatorio }) {
  const nm: Record<string, string> = { rentabilidade: 'Rentabilidade', caixa: 'Caixa e capital de giro', endividamento: 'Endividamento', gestao: 'Gestão (PPS)' };
  return (
    <div className={s.rep}>
      <h3>Resumo executivo</h3>
      <p>{r.resumo}</p>
      {r.achados.length > 0 && <><p>Principais achados:</p><ul>{r.achados.map((a, i) => <li key={i}>{a}</li>)}</ul></>}
      <h3>Análise por dimensão</h3>
      {Object.keys(nm).map(k => {
        const t = r.dimensoes[k as keyof Relatorio['dimensoes']];
        return t ? <p key={k}><b>{nm[k]}. </b>{t}</p> : null;
      })}
      {r.riscos.length > 0 && <><h3>Riscos prioritários</h3><ol>{r.riscos.map((x, i) => <li key={i}>{x}</li>)}</ol></>}
      {r.prioridades.length > 0 && <>
        <h3>Prioridades de ação</h3>
        <ol>{r.prioridades.map((x, i) => <li key={i}><b>{x.titulo}</b> Indicador: {x.indicador}. {x.porque}</li>)}</ol>
      </>}
    </div>
  );
}

export function Painel({ c, avisos, estado }: { c: Resultado; avisos: string[]; estado: Estado }) {
  const dn = { rent: 'Rentabilidade', cx: 'Caixa e capital de giro', div: 'Endividamento', gest: 'Gestão PPS' } as const;
  const dl = { rent: 'Rentabilidade', cx: 'Caixa', div: 'Endividamento' } as const;
  const rows: [string, number, boolean?][] = [['Faturamento bruto', c.RB], ['(−) Custos variáveis', -c.CV], ['= Margem de contribuição', c.MC, true], ['(−) Despesas fixas', -c.CF], ['= Resultado operacional', c.RO, true], ['(−) Juros estimados', -c.J], ['= Lucro líquido gerencial', c.LG, true]];
  const v = estado.v;
  return (
    <div className={s.painel}>
      <p className={s.hint}>{[v.nome, v.seg, v.reg, v.cid].filter(Boolean).join(' · ')} · Diagnóstico de {new Date().toLocaleDateString('pt-BR')} · Confiança dos dados: {c.conf}</p>
      {c.locks.length > 0 && <p className={s.lock}>Classificação limitada a &quot;Risco&quot; por: {c.locks.join('; ')}.</p>}
      {avisos.length > 0 && <>
        <h3>Dados a conferir</h3>
        <ul className={s.alertas}>{avisos.map((x, i) => <li key={i} className={s.grave}>{x}</li>)}</ul>
        <p className={s.hint}>Esses pontos aparecem no relatório como &quot;a validar&quot;.</p>
      </>}
      <h3>Notas por dimensão</h3>
      <div className={s.dims}>
        {(Object.keys(dn) as (keyof typeof dn)[]).map(k => (
          <div key={k} className={s.dim}><span>{dn[k]}</span><div className={s.bar}><i style={{ width: (c.dims[k] ?? 0) + '%' }} /></div><b>{c.dims[k] == null ? '—' : Math.round(c.dims[k] as number)}</b></div>
        ))}
      </div>
      <p className={s.hint}>PPS por pilar: {PPS.map((p, i) => p[0] + ' ' + (c.pil[i] == null ? '—' : Math.round(c.pil[i] as number))).join(' · ')}</p>
      {c.al.length > 0 && <>
        <h3>Alertas</h3>
        <ul className={s.alertas}>{c.al.map(([t, grave], i) => <li key={i} className={grave ? s.grave : undefined}>{t}</li>)}</ul>
      </>}
      <h3>Painel de indicadores</h3>
      <div className={s.scroll}>
        <table className={s.tabela}>
          <thead><tr><th>Indicador</th><th className={s.colDim}>Dimensão</th><th className={s.n}>Valor</th><th>Situação</th></tr></thead>
          <tbody>{Object.entries(c.I).map(([k, x]) => (
            <tr key={k}><td>{x.nm}</td><td className={s.colDim}>{dl[x.d]}</td><td className={s.n}>{x.f(x.v)}</td><td><span className={`${s.dot} ${s['st' + x.st]}`} />{STN[x.st]}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <h3>DRE gerencial mensal</h3>
      <div className={s.scroll}>
        <table className={s.tabela}>
          <thead><tr><th>Linha</th><th className={s.n}>R$/mês</th><th className={s.n}>% fat.</th></tr></thead>
          <tbody>{rows.map(([l, val, tot]) => (
            <tr key={l} className={tot ? s.tot : undefined}><td>{l}</td><td className={s.n}>{R(val)}</td><td className={s.n}>{c.RB ? P(val / c.RB) : '—'}</td></tr>
          ))}</tbody>
        </table>
      </div>
      {c.unk > 0 && <p className={s.hint}>{c.unk} dívida(s) sem taxa informada: os juros estão subestimados.</p>}
    </div>
  );
}
