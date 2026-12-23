import { Fragment, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Settings2 } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate, fmtMoney, todayIso } from '../lib/format';
import { atualizar, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { aprovaDespesa, type Despesa } from '../lib/financas';
import { preverCaixa, type CaixaConfig, type DespesaMensal, type LancamentoFin } from '../lib/caixa';

const mesCurto = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('.', '').replace(' de ', '/');
const mesLongo = (m: string) => { const s = new Date(m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); return s[0].toUpperCase() + s.slice(1); };

export function CaixaFuturo({ u, despesas, carregando }: { u: UsuarioEquipe; despesas: Despesa[]; carregando: boolean }) {
  const { rows: mensais, loading: l1, error: e1 } = useTable<DespesaMensal>('despesas_mensais');
  const { rows: cfgs, loading: l2, error: e2 } = useTable<CaixaConfig>('caixa_config');
  const { rows: lancamentos, loading: l3, error: e3 } = useTable<LancamentoFin>('financeiro_lancamentos');
  const [quantos, setQuantos] = useState(6);
  const [aberto, setAberto] = useState<string | null>(null);
  const [editar, setEditar] = useState(false);
  const cfg = cfgs[0];
  const edita = aprovaDespesa(u);
  const hoje = todayIso();
  const p = useMemo(() => preverCaixa({ hoje, quantos, cfg, mensais, despesas, lancamentos }), [hoje, quantos, cfg, mensais, despesas, lancamentos]);
  const erro = e1 || e2 || e3;
  if (erro) return <p className="erro" role="alert">Não foi possível montar a previsão. {erro}</p>;
  if (carregando || l1 || l2 || l3) return <p className="muted">Carregando…</p>;
  const entradas = p.meses.reduce((a, m) => a + m.entradas, 0);
  const saidas = p.meses.reduce((a, m) => a + m.saidas, 0);
  const fim = p.meses[p.meses.length - 1];
  const max = Math.max(1, ...p.meses.flatMap((m) => [m.entradas, m.saidas]));
  const reserva = Number(cfg?.reserva || 0);
  const faltam = [p.saldoHoje == null && 'o saldo da conta', cfg?.receita_mensal == null && 'a receita mensal prevista'].filter(Boolean).join(' e ');
  const valor = (v: number | null) => (v == null ? '—' : <span className={v < 0 ? 'caixa-neg' : ''}>{fmtMoney(v)}</span>);
  return (
    <>
      <div className="desp-topo">
        <div className="seg" role="group" aria-label="Período">{[3, 6, 12].map((n) => <button key={n} className={quantos === n ? 'ativo' : ''} onClick={() => setQuantos(n)}>{n} meses</button>)}</div>
        <span style={{ flex: 1 }} />
        {edita && <button className="btn primario" onClick={() => setEditar(true)}><Settings2 size={16} /> Saldo e receita prevista</button>}
      </div>
      {faltam && <p className="bloco caixa-aviso"><AlertTriangle size={17} /> <span>Falta informar {faltam}. {edita ? 'Use o botão "Saldo e receita prevista".' : 'Quem informa é o Financeiro.'} Até lá a previsão fica incompleta.</span></p>}
      {p.menor && p.menor.saldo < 0 && <p className="bloco caixa-aviso critico"><AlertTriangle size={17} /> <span>O caixa pode ficar negativo: <b className="desp-valor">{fmtMoney(p.menor.saldo)}</b> em {fmtDate(p.menor.data)}.</span></p>}
      {p.menor && p.menor.saldo >= 0 && reserva > 0 && p.menor.saldo < reserva && <p className="bloco caixa-aviso"><AlertTriangle size={17} /> <span>O caixa pode ficar abaixo da reserva de {fmtMoney(reserva)}: {fmtMoney(p.menor.saldo)} em {fmtDate(p.menor.data)}.</span></p>}
      <div className="grade desp-kpis">
        <div className="kpi desp-kpi sem-clique"><small>Saldo estimado hoje</small><b>{valor(p.saldoHoje)}</b><span>{cfg?.saldo_em ? `a partir do saldo de ${fmtDate(cfg.saldo_em)}` : 'saldo não informado'}</span></div>
        <div className="kpi desp-kpi sem-clique"><small>Deve entrar</small><b>{fmtMoney(entradas)}</b><span>em {quantos} meses</span></div>
        <div className="kpi desp-kpi sem-clique"><small>Deve sair</small><b>{fmtMoney(saidas)}</b><span>em {quantos} meses</span></div>
        <div className="kpi desp-kpi sem-clique"><small>Saldo no fim de {mesCurto(fim.mes)}</small><b>{valor(fim.saldo)}</b><span>{p.menor ? `menor saldo: ${fmtMoney(p.menor.saldo)} em ${fmtDate(p.menor.data)}` : `resultado: ${fmtMoney(entradas - saidas)}`}</span></div>
      </div>
      <section className="bloco">
        <div className="caixa-titulo"><h2>Entradas e saídas previstas</h2><span className="caixa-legenda"><span><i className="entra" /> Entradas</span><span><i className="sai" /> Saídas</span></span></div>
        <div className="caixa-grafico" style={{ gridTemplateColumns: `repeat(${quantos}, minmax(0, 1fr))` }}>
          {p.meses.map((m) => (
            <button type="button" key={m.mes} className={'caixa-col' + (aberto === m.mes ? ' ativo' : '')} onClick={() => setAberto(aberto === m.mes ? null : m.mes)} aria-label={`${mesLongo(m.mes)}: entradas ${fmtMoney(m.entradas)}, saídas ${fmtMoney(m.saidas)}`}>
              <span className="caixa-barras"><i className="entra" style={{ height: (m.entradas / max) * 100 + '%' }} /><i className="sai" style={{ height: (m.saidas / max) * 100 + '%' }} /></span>
              <small>{mesCurto(m.mes).split('/')[0]}<span className={quantos === 12 ? 'so-desk' : ''}>/{mesCurto(m.mes).split('/')[1]}</span></small>
              <span className="caixa-dica" aria-hidden="true"><b>{mesLongo(m.mes)}</b><span>Entradas {fmtMoney(m.entradas)}</span><span>Saídas {fmtMoney(m.saidas)}</span>{m.saldo != null && <span>Saldo no fim {fmtMoney(m.saldo)}</span>}</span>
            </button>
          ))}
        </div>
        <div style={{ overflowX: 'auto' }}><table className="tabela caixa-tabela">
          <thead><tr><th>Mês</th><th className="num">Entradas</th><th className="num">Saídas</th><th className="num so-desk-cel">Resultado</th><th className="num">Saldo no fim</th></tr></thead>
          <tbody>
            {p.meses.map((m, i) => (
              <Fragment key={m.mes}>
                <tr className={aberto === m.mes ? 'aberto' : ''}>
                  <td><button type="button" className="caixa-mes" aria-expanded={aberto === m.mes} onClick={() => setAberto(aberto === m.mes ? null : m.mes)}>{aberto === m.mes ? <ChevronDown size={15} /> : <ChevronRight size={15} />}<span className="so-desk">{mesLongo(m.mes)}</span><span className="so-mob">{mesCurto(m.mes)}</span></button>{i === 0 && <small className="muted"> a partir de hoje</small>}</td>
                  <td className="num">{fmtMoney(m.entradas)}</td><td className="num">{fmtMoney(m.saidas)}</td><td className="num so-desk-cel">{valor(m.entradas - m.saidas)}</td><td className="num"><b>{valor(m.saldo)}</b></td>
                </tr>
                {aberto === m.mes && <tr className="caixa-detalhe"><td colSpan={5}>
                  {!m.movimentos.length ? <p className="muted">Nada previsto neste mês.</p> : <ul>{m.movimentos.map((x, k) => (
                    <li key={k}><span>{fmtDate(x.data)}</span><span><b>{x.titulo}</b><small className="muted">{x.origem}</small></span><b className={x.valor < 0 ? '' : 'caixa-pos'}>{x.valor < 0 ? '− ' : '+ '}{fmtMoney(Math.abs(x.valor))}</b></li>
                  ))}</ul>}
                </td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table></div>
      </section>
      <details className="bloco caixa-como">
        <summary>Como a previsão é calculada</summary>
        <ul>
          <li>Saídas: contas aprovadas ou aguardando aprovação, contas previstas do Financeiro e despesas mensais que ainda não foram lançadas. O que venceu e não foi pago conta como saída de hoje. No mesmo dia, as saídas contam antes das entradas.</li>
          <li>Entradas: em cada mês vale o maior entre a receita mensal prevista e as receitas já lançadas na Gestão financeira. Os dois nunca são somados.</li>
          <li>Saldo de hoje: o saldo informado, mais as receitas recebidas e menos as despesas pagas depois daquela data. As baixas da tela Mensalidades não entram sozinhas: lance o recebimento na Gestão financeira.</li>
        </ul>
        {p.receitasAtrasadas > 0 && <p>{fmtMoney(p.receitasAtrasadas)} em receitas de meses anteriores ainda não recebidas ficaram fora da previsão.</p>}
        {cfg?.atualizado_por && <p className="muted peq-txt">Saldo e receita atualizados por {cfg.atualizado_por}{cfg.atualizado_em ? ' em ' + fmtDate(cfg.atualizado_em) : ''}.</p>}
      </details>
      {editar && <ConfigForm u={u} cfg={cfg} onClose={() => setEditar(false)} />}
    </>
  );
}

function ConfigForm({ u, cfg, onClose }: { u: UsuarioEquipe; cfg?: CaixaConfig; onClose: () => void }) {
  const { rows: folhas } = useTable<{ competencia: string; valor: number }>('financeiro_econsig');
  const txt = (v?: number | null) => (v == null ? '' : String(v));
  const [f, setF] = useState({ saldo: txt(cfg?.saldo), saldo_em: cfg?.saldo_em || todayIso(), receita_mensal: txt(cfg?.receita_mensal), receita_dia: txt(cfg?.receita_dia), reserva: txt(cfg?.reserva) });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const up = (v: Partial<typeof f>) => setF((x) => ({ ...x, ...v }));
  const ultima = [...folhas].sort((a, b) => b.competencia.localeCompare(a.competencia))[0];
  const salvar = async () => {
    if (busy) return;
    setErro('');
    const num = (s: string) => (s.trim() === '' ? null : Math.round(Number(s) * 100) / 100);
    const saldo = num(f.saldo), receita = num(f.receita_mensal), reserva = num(f.reserva), dia = f.receita_dia === '' ? null : Number(f.receita_dia);
    if ([saldo, receita, reserva].some((v) => v != null && !Number.isFinite(v)) || (receita ?? 0) < 0 || (reserva ?? 0) < 0) return setErro('Confira os valores.');
    if (saldo != null && (!f.saldo_em || f.saldo_em > todayIso())) return setErro('Informe a data do saldo (não pode ser futura).');
    if (dia != null && (!Number.isInteger(dia) || dia < 1 || dia > 31)) return setErro('O dia do recebimento vai de 1 a 31.');
    setBusy(true);
    try {
      await atualizar('caixa_config', 1, { saldo, saldo_em: saldo == null ? null : f.saldo_em, receita_mensal: receita, receita_dia: dia, reserva, atualizado_por: u.nome, atualizado_em: new Date().toISOString() });
      flash('Previsão atualizada.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo="Saldo e receita prevista" onClose={() => !busy && onClose()} base={<><button className="btn" onClick={onClose} disabled={busy}>Voltar</button><button className="btn primario" onClick={salvar} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <fieldset className="grade" disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="grade g2">
          <Campo label="Saldo em conta (R$)" dica="Some todas as contas da associação."><input type="number" inputMode="decimal" step="0.01" value={f.saldo} onChange={(e) => up({ saldo: e.target.value })} /></Campo>
          <Campo label="Saldo no fim do dia"><input type="date" max={todayIso()} value={f.saldo_em} onChange={(e) => up({ saldo_em: e.target.value })} /></Campo>
        </div>
        <div className="grade g2">
          <Campo label="Receita mensal prevista (R$)" dica="Mensalidades e o que costuma entrar todo mês."><input type="number" inputMode="decimal" min="0" step="0.01" value={f.receita_mensal} onChange={(e) => up({ receita_mensal: e.target.value })} /></Campo>
          <Campo label="Dia em que costuma entrar" dica="Vazio: conta no último dia do mês."><input type="number" inputMode="numeric" min="1" max="31" value={f.receita_dia} onChange={(e) => up({ receita_dia: e.target.value })} /></Campo>
        </div>
        {ultima && <button type="button" className="btn peq" style={{ justifySelf: 'start' }} onClick={() => up({ receita_mensal: String(ultima.valor) })}>Usar o Econsig de {ultima.competencia.slice(5, 7)}/{ultima.competencia.slice(0, 4)} ({fmtMoney(Number(ultima.valor))})</button>}
        <Campo label="Reserva mínima (R$)" dica="Opcional. A tela avisa quando a previsão ficar abaixo deste valor."><input type="number" inputMode="decimal" min="0" step="0.01" value={f.reserva} onChange={(e) => up({ reserva: e.target.value })} /></Campo>
      </fieldset>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
