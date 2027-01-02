import { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import { CalendarClock, Check, CircleDollarSign, Clock, Download, FileText, Plus, Printer, Receipt, Search, ShieldCheck, Stamp, Store, TrendingUp, Undo2, Users, X } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate, fmtMoney, maskPhone, todayIso } from '../lib/format';
import { atualizar, save, useTable } from '../lib/store';
import { ORG } from '../lib/config';
import { href } from '../lib/router';
import { SETORES, type UsuarioEquipe } from '../lib/types';
import {
  FORMAS_PAGAMENTO, PLANO_DESPESAS, STATUS_DESPESA, TIPOS_FORNECEDOR, aprovaDespesa, cadastraFornecedor, daAval, grupoDaCategoria, lancaDespesa, precisaAval,
  type Despesa, type Fornecedor, type GrupoComAba, type StatusDespesa, type TipoFornecedor,
} from '../lib/financas';
import { VerComprovante } from './Comprovante';
import { faltaLancar, mesMais, type DespesaMensal } from '../lib/caixa';
import { CaixaFuturo } from './CaixaFuturo';
import { DespesasMensais } from './DespesasMensais';
import { Barra } from './Layout';

export type AbaDespesas = 'despesas' | 'mensais' | 'caixa' | 'fornecedores' | 'cassems' | 'diretoria' | 'relatorio';
const ABA_GRUPO: Partial<Record<AbaDespesas, GrupoComAba>> = { cassems: 'Segurança Cassems', diretoria: 'Diretoria' };
const mesLabel = (m: string) => new Date(m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const somaValor = (l: Despesa[]) => l.reduce((a, d) => a + Number(d.valor || 0), 0);
const valida = (d: Despesa) => d.status !== 'cancelada' && d.status !== 'recusada';

export function Despesas({ u, aba }: { u: UsuarioEquipe; aba: AbaDespesas }) {
  // a aba fica no endereço, para o menu e os atalhos abrirem direto nela
  const setAba = (a: AbaDespesas) => { window.location.hash = href(a === 'caixa' ? '/painel/caixa-futuro' : a === 'mensais' ? '/painel/despesas-mensais' : a === 'despesas' ? '/painel/despesas' : '/painel/despesas?aba=' + a); };
  const { rows: despesas, loading, error } = useTable<Despesa>('despesas');
  const { rows: fornecedores } = useTable<Fornecedor>('fornecedores');
  // no celular as abas rolam de lado: deixa a atual à vista
  const abas = useRef<HTMLDivElement>(null);
  useEffect(() => { const c = abas.current; const b = c?.querySelector<HTMLElement>('.ativo'); if (c && b) c.scrollLeft = b.offsetLeft - c.offsetLeft - 12; }, [aba]);
  const porId = useMemo(() => new Map(fornecedores.map((f) => [f.id, f])), [fornecedores]);
  const pendentes = despesas.filter((d) => d.status === 'aguardando');
  const { rows: mensais } = useTable<DespesaMensal>('despesas_mensais');
  const faltam = lancaDespesa(u) && !loading ? faltaLancar(mensais, todayIso().slice(0, 7), despesas).length : 0;
  return (
    <>
      <Barra titulo="Despesas e compras" sub="A Secretaria lança, os diretores pedem e o Financeiro aprova e paga. A Diretoria e o Conselho Fiscal acompanham." />
      <div className="seg desp-abas" ref={abas}>
        <button className={aba === 'despesas' ? 'ativo' : ''} onClick={() => setAba('despesas')}><Receipt size={15} /> Despesas{pendentes.length > 0 && <b className="btn-contador">{pendentes.length}</b>}</button>
        <button className={aba === 'mensais' ? 'ativo' : ''} onClick={() => setAba('mensais')}><CalendarClock size={15} /> Despesas mensais{faltam > 0 && <b className="btn-contador">{faltam}</b>}</button>
        <button className={aba === 'caixa' ? 'ativo' : ''} onClick={() => setAba('caixa')}><TrendingUp size={15} /> Caixa futuro</button>
        <button className={aba === 'fornecedores' ? 'ativo' : ''} onClick={() => setAba('fornecedores')}><Store size={15} /> Fornecedores</button>
        <button className={aba === 'cassems' ? 'ativo' : ''} onClick={() => setAba('cassems')}><ShieldCheck size={15} /> Segurança Cassems</button>
        <button className={aba === 'diretoria' ? 'ativo' : ''} onClick={() => setAba('diretoria')}><Users size={15} /> Diretoria</button>
        <button className={aba === 'relatorio' ? 'ativo' : ''} onClick={() => setAba('relatorio')}><FileText size={15} /> Relatório</button>
      </div>
      {error && <p className="erro" role="alert">Não foi possível carregar as despesas. {error}</p>}
      {aba === 'despesas' && <ListaDespesas u={u} despesas={despesas} loading={loading} fornecedores={fornecedores} porId={porId} />}
      {ABA_GRUPO[aba] && <ListaDespesas key={aba} grupo={ABA_GRUPO[aba]} u={u} despesas={despesas} loading={loading} fornecedores={fornecedores} porId={porId} />}
      {aba === 'mensais' && <DespesasMensais u={u} despesas={despesas} carregando={loading} fornecedores={fornecedores} />}
      {aba === 'caixa' && <CaixaFuturo u={u} despesas={despesas} carregando={loading} />}
      {aba === 'fornecedores' && <ListaFornecedores u={u} fornecedores={fornecedores} despesas={despesas} />}
      {aba === 'relatorio' && <Relatorio u={u} despesas={despesas} porId={porId} />}
    </>
  );
}

/* ============================ DESPESAS ============================ */
/** Com `grupo`, a mesma lista mostra e lança só as despesas daquele grupo. */
function ListaDespesas({ u, grupo, despesas: todas, loading, fornecedores, porId }: { grupo?: GrupoComAba; u: UsuarioEquipe; despesas: Despesa[]; loading: boolean; fornecedores: Fornecedor[]; porId: Map<string, Fornecedor> }) {
  const despesas = useMemo(() => (grupo ? todas.filter((d) => grupoDaCategoria(d.categoria) === grupo) : todas), [todas, grupo]);
  const [mes, setMes] = useState(todayIso().slice(0, 7));
  const [filtro, setFiltro] = useState<'todas' | StatusDespesa>('todas');
  const [busca, setBusca] = useState('');
  const [edit, setEdit] = useState<Partial<Despesa> | null>(null);
  const [acao, setAcao] = useState<{ tipo: 'recusar' | 'pagar' | 'negar_aval'; d: Despesa } | null>(null);
  const presidente = daAval(u) && !aprovaDespesa(u);
  const lanca = lancaDespesa(u);
  const aprova = aprovaDespesa(u);
  const doMes = despesas.filter((d) => !mes || d.competencia?.startsWith(mes));
  // pendências de qualquer mês ficam sempre à vista
  const base = filtro === 'aguardando' || filtro === 'aprovada' ? despesas : doMes;
  const q = busca.trim().toLowerCase();
  const lista = base
    .filter((d) => filtro === 'todas' || d.status === filtro)
    .filter((d) => !q || [d.descricao, d.categoria, porId.get(d.fornecedor_id ?? '')?.nome, d.documento_ref].join(' ').toLowerCase().includes(q))
    .sort((a, b) => (presidente ? (a.aval_status === 'pendente' ? 0 : 1) - (b.aval_status === 'pendente' ? 0 : 1) : 0) || (a.status === 'aguardando' ? 0 : 1) - (b.status === 'aguardando' ? 0 : 1) || String(a.vencimento || a.competencia).localeCompare(String(b.vencimento || b.competencia)));
  const kpis: [string, number, string, typeof filtro][] = [
    ['Aguardando aprovação', somaValor(despesas.filter((d) => d.status === 'aguardando')), despesas.filter((d) => d.status === 'aguardando').length + ' lançamento(s)', 'aguardando'],
    ['Aprovadas a pagar', somaValor(despesas.filter((d) => d.status === 'aprovada')), despesas.filter((d) => d.status === 'aprovada').length + ' conta(s)', 'aprovada'],
    ['Pagas na competência', somaValor(doMes.filter((d) => d.status === 'paga')), doMes.filter((d) => d.status === 'paga').length + ' pagamento(s)', 'paga'],
    ['Total da competência', somaValor(doMes.filter(valida)), 'sem recusadas e canceladas', 'todas'],
  ];
  const nova = () => setEdit({ tipo: 'despesa', descricao: '', ...(grupo ? { grupo, categoria: PLANO_DESPESAS.find((g) => g.grupo === grupo)!.categorias[0] } : { grupo: 'Administrativas', categoria: 'Material de escritório' }), competencia: mes || todayIso().slice(0, 7), vencimento: todayIso(), status: 'aguardando', setor_solicitante: u.setor, forma_pagamento: 'Pix' });
  const pedirAval = async (d: Despesa) => {
    if (!confirm(`Pedir o aval do Presidente para "${d.descricao}" (${fmtMoney(Number(d.valor))})?`)) return;
    try { await atualizar('despesas', d.id, { aval_status: 'pendente' }); flash('Pedido de aval enviado ao Presidente.'); } catch (e) { flash(errMsg(e), true); }
  };
  const darAval = async (d: Despesa) => {
    if (!confirm(`Dar o aval para "${d.descricao}" de ${fmtMoney(Number(d.valor))}?`)) return;
    try { await atualizar('despesas', d.id, { aval_status: 'aprovado' }); flash('Aval dado. O Financeiro pode pagar.'); } catch (e) { flash(errMsg(e), true); }
  };
  const aprovar = async (d: Despesa) => {
    if (!confirm(`Aprovar "${d.descricao}" de ${fmtMoney(Number(d.valor))}?`)) return;
    try { await atualizar('despesas', d.id, { status: 'aprovada', aprovado_por: u.nome, aprovado_em: new Date().toISOString(), motivo_recusa: null }); flash('Despesa aprovada.'); } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <>
      <div className="desp-topo">
        <Campo label="Competência"><span className="linha" style={{ gap: 6, flexWrap: 'nowrap' }}><input type="month" value={mes} onChange={(e) => setMes(e.target.value)} />{mes && <button className="btn peq" onClick={() => setMes('')} title="Ver todas as competências">Todas</button>}</span></Campo>
        <div className="crm-busca desp-busca"><Search size={15} /><input aria-label="Buscar despesa" placeholder="Buscar descrição, fornecedor ou nota" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {lanca && <button className="btn primario" onClick={nova}><Plus size={16} /> {grupo ? 'Lançar gasto' : 'Lançar despesa'}</button>}
      </div>
      {u.setor === 'conselho_fiscal' && !u.admin && <p className="muted peq-txt" style={{ margin: '0 0 10px' }}>Conselho Fiscal: acompanhamento dos registros lançados, somente leitura.</p>}
      {presidente && despesas.some((d) => d.aval_status === 'pendente') && <p className="bloco" style={{ margin: '0 0 10px', padding: '10px 14px', borderLeft: '4px solid var(--ouro, #d4a72c)' }}>{despesas.filter((d) => d.aval_status === 'pendente').length} despesa(s) aguardando o seu aval: estão no topo da lista.</p>}
      <div className="grade desp-kpis">
        {kpis.map(([t, v, s, f]) => (
          <button type="button" key={t} className={'kpi desp-kpi' + (filtro === f && f !== 'todas' ? ' ativo' : '')} onClick={() => setFiltro(filtro === f ? 'todas' : f)}>
            <small>{t}</small><b>{loading ? '—' : fmtMoney(v)}</b><span>{s}</span>
          </button>
        ))}
      </div>
      <div className="seg desp-filtro">
        {(['todas', 'aguardando', 'aprovada', 'paga', 'recusada', 'cancelada'] as const).map((s) => (
          <button key={s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>{s === 'todas' ? 'Todas' : STATUS_DESPESA[s].nome.replace(' · a pagar', '')}</button>
        ))}
      </div>
      <div className="bloco desp-bloco">
        {loading ? <p className="muted">Carregando…</p> : !lista.length ? <p className="muted">Nenhuma despesa neste filtro{mes ? ' em ' + mesLabel(mes) : ''}.</p> : (
          <div className="desp-lista">
            {lista.map((d) => {
              const f = porId.get(d.fornecedor_id ?? '');
              const vencida = d.status === 'aprovada' && d.vencimento && d.vencimento < todayIso();
              return (
                <article key={d.id} className={'desp-item st-' + d.status}>
                  <button type="button" className="desp-info" onClick={() => setEdit(d)}>
                    <span className="desp-linha1"><b>{d.descricao}</b><span className="desp-valor">{fmtMoney(Number(d.valor))}</span></span>
                    <span className="desp-linha2">
                      <span className={'tag ' + STATUS_DESPESA[d.status].cor}>{STATUS_DESPESA[d.status].nome}</span>
                      {d.tipo === 'compra' && <span className="tag laranja">Compra</span>}
                      {d.tipo === 'reembolso' && <span className="tag laranja">Reembolso</span>}
                      {d.aval_status && <span className={'tag ' + (d.aval_status === 'aprovado' ? 'verde' : d.aval_status === 'negado' ? 'vermelho' : 'laranja')}>{d.aval_status === 'pendente' ? 'Aguardando aval do Presidente' : d.aval_status === 'aprovado' ? 'Com aval do Presidente' : 'Aval negado'}</span>}
                      {!d.aval_status && d.status === 'aprovada' && precisaAval(d, u) && <span className="tag laranja">Precisa de aval</span>}
                      <span>{d.categoria}</span>
                      {f && <span>· {f.nome}</span>}
                    </span>
                    <small className="muted desp-linha3">
                      {d.status === 'paga' ? `Paga em ${fmtDate(d.pago_em ?? undefined)}` : d.vencimento ? `Vence em ${fmtDate(d.vencimento)}` : 'Sem vencimento'}
                      {vencida && <b className="desp-vencida"> · vencida</b>}
                      {' · '}{d.solicitante_id ? 'pedido de ' : 'lançada por '}{d.solicitado_por || '—'}
                      {d.status === 'recusada' && d.motivo_recusa ? ` · motivo: ${d.motivo_recusa}` : ''}
                      {d.aval_status === 'negado' && d.aval_obs ? ` · aval negado: ${d.aval_obs}` : ''}
                    </small>
                  </button>
                  {aprova && (d.status === 'aguardando' || d.status === 'aprovada') && (
                    <div className="desp-acoes">
                      {d.status === 'aguardando' && <><button className="btn peq primario" onClick={() => aprovar(d)}><Check size={14} /> Aprovar</button><button className="btn peq perigo" onClick={() => setAcao({ tipo: 'recusar', d })}><X size={14} /> Recusar</button></>}
                      {d.status === 'aprovada' && (d.aval_status === 'pendente' || d.aval_status === 'negado' || precisaAval(d, u) ? null : <button className="btn peq primario" onClick={() => setAcao({ tipo: 'pagar', d })}><CircleDollarSign size={14} /> Registrar pagamento</button>)}
                      {(d.aval_status == null || d.aval_status === 'negado') && <button className="btn peq" onClick={() => pedirAval(d)}><Stamp size={14} /> {d.aval_status === 'negado' ? 'Pedir aval de novo' : 'Pedir aval do Presidente'}</button>}
                    </div>
                  )}
                  {presidente && d.aval_status === 'pendente' && (
                    <div className="desp-acoes">
                      <button className="btn peq primario" onClick={() => darAval(d)}><Check size={14} /> Dar aval</button>
                      <button className="btn peq perigo" onClick={() => setAcao({ tipo: 'negar_aval', d })}><X size={14} /> Negar</button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
      <p className="muted peq-txt">A aprovação no sistema não substitui as assinaturas exigidas pelo Estatuto.</p>
      {edit && <DespesaForm key={edit.id || 'nova-' + (edit.descricao ?? '')} grupo={edit.id ? undefined : grupo} u={u} inicial={edit} fornecedores={fornecedores} lancadas={despesas} onRepetir={(d) => setEdit(copiaDespesa(d))} onClose={() => setEdit(null)} />}
      {acao && <AcaoForm u={u} acao={acao} onClose={() => setAcao(null)} />}
    </>
  );
}

/** Novo lançamento com os dados de um anterior: valor e datas ficam para conferir. */
const copiaDespesa = (d: Despesa): Partial<Despesa> => ({
  tipo: d.tipo === 'reembolso' ? 'despesa' : d.tipo, descricao: d.descricao, categoria: d.categoria, grupo: d.grupo, fornecedor_id: d.fornecedor_id, valor: d.valor, forma_pagamento: d.forma_pagamento,
  setor_solicitante: d.setor_solicitante, justificativa: d.justificativa, competencia: todayIso().slice(0, 7), status: 'aguardando',
});

function DespesaForm({ u, grupo, inicial, fornecedores, lancadas, onRepetir, onClose }: { grupo?: GrupoComAba; lancadas: Despesa[]; onRepetir: (d: Despesa) => void; u: UsuarioEquipe; inicial: Partial<Despesa>; fornecedores: Fornecedor[]; onClose: () => void }) {
  const [f, setF] = useState<Partial<Despesa>>({ ...inicial, competencia: (inicial.competencia || todayIso()).slice(0, 7) });
  const [repetir, setRepetir] = useState(1);
  const [novoForn, setNovoForn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const aprova = aprovaDespesa(u);
  const nova = !f.id;
  const editavel = lancaDespesa(u) && (aprova || nova || f.status === 'aguardando' || f.status === 'recusada');
  const up = (v: Partial<Despesa>) => setF((x) => ({ ...x, ...v }));
  // descrições já lançadas, sem repetir, da mais recente para a mais antiga
  const anteriores = [...new Map([...lancadas].sort((a, b) => String(a.criado_em).localeCompare(String(b.criado_em))).map((d) => [d.descricao.trim().toLowerCase(), d])).values()].reverse();
  const igual = nova && f.descricao ? anteriores.find((d) => d.descricao.trim().toLowerCase() === f.descricao!.trim().toLowerCase()) : undefined;
  const ativos = fornecedores.filter((x) => x.ativo || x.id === f.fornecedor_id).sort((a, b) => a.nome.localeCompare(b.nome));
  const salvar = async (status?: StatusDespesa) => {
    if (busy || !editavel) return;
    setErro('');
    const valor = Number(f.valor);
    if (!f.descricao?.trim() || f.descricao.trim().length < 3) return setErro('Descreva a despesa.');
    if (!Number.isFinite(valor) || valor <= 0) return setErro('Informe um valor maior que zero.');
    if (!f.competencia) return setErro('Informe a competência.');
    if (f.tipo === 'compra' && !f.justificativa?.trim()) return setErro('Para compras, informe a justificativa.');
    setBusy(true);
    try {
      const base = {
        tipo: f.tipo || 'despesa', descricao: f.descricao.trim(), categoria: f.categoria || 'Outros', grupo: grupoDaCategoria(f.categoria || 'Outros'),
        fornecedor_id: f.fornecedor_id || null, valor: Math.round(valor * 100) / 100, forma_pagamento: f.forma_pagamento || null,
        documento_ref: f.documento_ref?.trim() || null, setor_solicitante: f.setor_solicitante || u.setor, justificativa: f.justificativa?.trim() || null,
      };
      if (nova) {
        const n = Math.max(1, Math.min(12, repetir));
        for (let i = 0; i < n; i++) {
          const comp = mesMais(f.competencia, i);
          const venc = f.vencimento ? mesMais(f.vencimento.slice(0, 7), i) + f.vencimento.slice(7) : null;
          await save('despesas', { ...base, competencia: comp + '-01', vencimento: venc && /^\d{4}-\d{2}-\d{2}$/.test(venc) ? venc : null, status: 'aguardando', solicitado_por: u.nome, solicitado_em: new Date().toISOString() }, u.nome);
        }
        flash(n > 1 ? `${n} despesas lançadas para aprovação.` : aprova ? 'Despesa lançada.' : 'Despesa enviada ao Financeiro para aprovação.');
      } else {
        await atualizar('despesas', f.id!, { ...base, competencia: f.competencia + '-01', vencimento: f.vencimento || null, ...(status ? { status } : {}), ...(status === 'aguardando' ? { motivo_recusa: null } : {}) });
        flash(status === 'cancelada' ? 'Despesa cancelada.' : status === 'aguardando' && f.status === 'recusada' ? 'Despesa reenviada ao Financeiro.' : 'Despesa atualizada.');
      }
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={nova ? (grupo ? 'Lançar gasto · ' + grupo : 'Lançar despesa') : f.tipo === 'compra' ? 'Compra' : f.tipo === 'reembolso' ? 'Reembolso' : 'Despesa'} onClose={() => !busy && onClose()} largo base={<>
      {!nova && editavel && f.status !== 'paga' && f.status !== 'cancelada' && <button className="btn perigo" style={{ marginRight: 'auto' }} disabled={busy} onClick={() => confirm('Cancelar esta despesa?') && salvar('cancelada')}>Cancelar despesa</button>}
      {!nova && aprova && f.status === 'cancelada' && <button className="btn" style={{ marginRight: 'auto' }} disabled={busy} onClick={() => salvar('aguardando')}><Undo2 size={15} /> Reabrir</button>}
      {!nova && lancaDespesa(u) && <button className="btn" disabled={busy} onClick={() => onRepetir(inicial as Despesa)}>Repetir pedido</button>}
      <button className="btn" onClick={onClose} disabled={busy}>Fechar</button>
      {editavel && f.status === 'recusada' && <button className="btn primario" disabled={busy} onClick={() => salvar('aguardando')}>Corrigir e reenviar</button>}
      {editavel && f.status !== 'recusada' && <button className="btn primario" disabled={busy} onClick={() => salvar()}>{busy ? 'Salvando…' : nova ? (aprova ? 'Lançar' : 'Enviar para aprovação') : 'Salvar'}</button>}
    </>}>
      {!nova && (
        <div className="desp-historico">
          <span className={'tag ' + STATUS_DESPESA[f.status as StatusDespesa].cor}>{STATUS_DESPESA[f.status as StatusDespesa].nome}</span>
          <small>Lançada por {f.solicitado_por || '—'}{f.solicitado_em ? ' em ' + fmtDate(f.solicitado_em) : ''}</small>
          {f.aprovado_por && <small>{f.status === 'recusada' ? 'Recusada' : 'Aprovada'} por {f.aprovado_por}{f.aprovado_em ? ' em ' + fmtDate(f.aprovado_em) : ''}</small>}
          {f.status === 'recusada' && f.motivo_recusa && <small className="erro">Motivo: {f.motivo_recusa}</small>}
          {f.aval_pedido_por && <small>Aval pedido por {f.aval_pedido_por}{f.aval_pedido_em ? ' em ' + fmtDate(f.aval_pedido_em) : ''}</small>}
          {f.aval_por && <small className={f.aval_status === 'negado' ? 'erro' : ''}>Aval {f.aval_status === 'negado' ? 'negado' : 'dado'} pelo Presidente ({f.aval_por}){f.aval_em ? ' em ' + fmtDate(f.aval_em) : ''}{f.aval_obs ? ': ' + f.aval_obs : ''}</small>}
          {f.pago_em && <small>Paga em {fmtDate(f.pago_em)}{f.pago_registrado_por ? ' · registrado por ' + f.pago_registrado_por : ''}</small>}
        </div>
      )}
      {(f.comprovante || f.tipo === 'reembolso') && (
        <div className="desp-historico">
          {f.gasto_em && <small>Data do gasto: {fmtDate(f.gasto_em)}</small>}
          {f.chave_pix && <small>Chave Pix de quem pediu: <b>{f.chave_pix}</b></small>}
          {f.comprovante && <span><VerComprovante arquivo={f.comprovante} /></span>}
        </div>
      )}
      {!editavel && !nova && <p className="muted peq-txt">{lancaDespesa(u) ? 'Esta despesa já foi analisada pelo Financeiro. Para alterar, fale com o Financeiro.' : 'Somente leitura.'}</p>}
      <fieldset className="grade" disabled={!editavel || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        {f.tipo !== 'reembolso' && <div className="seg" style={{ justifySelf: 'start' }}>
          <button type="button" className={f.tipo !== 'compra' ? 'ativo' : ''} onClick={() => up({ tipo: 'despesa' })}>Despesa / conta</button>
          <button type="button" className={f.tipo === 'compra' ? 'ativo' : ''} onClick={() => up({ tipo: 'compra' })}>Pedido de compra</button>
        </div>}
        <Campo label="Descrição *"><input maxLength={240} value={f.descricao || ''} placeholder={f.tipo === 'compra' ? 'Ex.: 10 resmas de papel A4' : grupo === 'Diretoria' ? 'Ex.: Ajuda de custo do Presidente' : grupo ? 'Ex.: Plantões de segurança na Cassems' : 'Ex.: Energia elétrica da sede'} list="despesas-anteriores" onChange={(e) => up({ descricao: e.target.value })} /></Campo>
        {nova && <datalist id="despesas-anteriores">{anteriores.slice(0, 100).map((d) => <option key={d.id} value={d.descricao}>{fmtMoney(Number(d.valor))}</option>)}</datalist>}
        {igual && f.valor == null && <button type="button" className="btn peq" style={{ justifySelf: 'start' }} onClick={() => up(copiaDespesa(igual))}>Usar os dados do último lançamento ({fmtMoney(Number(igual.valor))})</button>}
        <div className="grade g2">
          <Campo label="Categoria">
            <select value={f.categoria} onChange={(e) => up({ categoria: e.target.value, grupo: grupoDaCategoria(e.target.value) })}>
              {PLANO_DESPESAS.filter((g) => !grupo || g.grupo === grupo).map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.categorias.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>)}
            </select>
          </Campo>
          <Campo label="Valor (R$) *"><input type="number" inputMode="decimal" min="0.01" step="0.01" value={f.valor ?? ''} onChange={(e) => up({ valor: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
        </div>
        <Campo label="Fornecedor, prestador ou funcionário">
          <span className="linha" style={{ gap: 6, flexWrap: 'nowrap' }}>
            <select style={{ flex: 1, minWidth: 0 }} value={f.fornecedor_id || ''} onChange={(e) => up({ fornecedor_id: e.target.value || null })}>
              <option value="">Não informado</option>
              {(Object.keys(TIPOS_FORNECEDOR) as TipoFornecedor[]).map((t) => {
                const do_tipo = ativos.filter((x) => x.tipo === t);
                return do_tipo.length ? <optgroup key={t} label={TIPOS_FORNECEDOR[t]}>{do_tipo.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</optgroup> : null;
              })}
            </select>
            {editavel && <button type="button" className="btn peq" onClick={() => setNovoForn(true)}><Plus size={14} /> Novo</button>}
          </span>
        </Campo>
        <div className="grade g3 desp-g3">
          <Campo label="Competência *"><input type="month" value={f.competencia || ''} onChange={(e) => up({ competencia: e.target.value })} /></Campo>
          <Campo label="Vencimento"><input type="date" value={f.vencimento || ''} onChange={(e) => up({ vencimento: e.target.value })} /></Campo>
          <Campo label="Forma de pagamento"><select value={f.forma_pagamento || ''} onChange={(e) => up({ forma_pagamento: e.target.value })}><option value="">—</option>{FORMAS_PAGAMENTO.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        </div>
        <div className="grade g2">
          <Campo label="Nota fiscal / documento"><input maxLength={120} value={f.documento_ref || ''} placeholder="Nº da NF, boleto ou recibo" onChange={(e) => up({ documento_ref: e.target.value })} /></Campo>
          <Campo label="Setor solicitante"><select value={f.setor_solicitante || ''} onChange={(e) => up({ setor_solicitante: e.target.value })}>{SETORES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
        </div>
        <Campo label={f.tipo === 'compra' ? 'Justificativa da compra *' : 'Observação'}><textarea rows={2} maxLength={1000} value={f.justificativa || ''} onChange={(e) => up({ justificativa: e.target.value })} /></Campo>
        {nova && (
          <Campo label="Repetir nos próximos meses" dica="Para parcelas com fim certo. Contas de todo mês, como água, luz e salários, ficam melhor em Despesas mensais.">
            <select value={repetir} onChange={(e) => setRepetir(Number(e.target.value))}>{[1, 2, 3, 6, 12].map((n) => <option key={n} value={n}>{n === 1 ? 'Somente este mês' : `${n} meses (inclui este)`}</option>)}</select>
          </Campo>
        )}
      </fieldset>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {novoForn && <FornecedorForm u={u} inicial={{ tipo: 'fornecedor', ativo: true }} onClose={(novo) => { setNovoForn(false); if (novo) up({ fornecedor_id: novo.id }); }} />}
    </Modal>
  );
}

function AcaoForm({ u, acao, onClose }: { u: UsuarioEquipe; acao: { tipo: 'recusar' | 'pagar' | 'negar_aval'; d: Despesa }; onClose: () => void }) {
  const [motivo, setMotivo] = useState('');
  const [data, setData] = useState(todayIso());
  const [forma, setForma] = useState(acao.d.forma_pagamento || 'Pix');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const ok = async () => {
    if (busy) return;
    setErro('');
    if (acao.tipo !== 'pagar' && motivo.trim().length < 3) return setErro('Informe o motivo.');
    if (acao.tipo === 'pagar' && (!data || data > todayIso())) return setErro('Informe a data do pagamento (não pode ser futura).');
    setBusy(true);
    try {
      if (acao.tipo === 'negar_aval') await atualizar('despesas', acao.d.id, { aval_status: 'negado', aval_obs: motivo.trim() });
      else if (acao.tipo === 'recusar') await atualizar('despesas', acao.d.id, { status: 'recusada', motivo_recusa: motivo.trim(), aprovado_por: u.nome, aprovado_em: new Date().toISOString() });
      else await atualizar('despesas', acao.d.id, { status: 'paga', pago_em: data, forma_pagamento: forma, pago_registrado_por: u.nome });
      flash(acao.tipo === 'negar_aval' ? 'Aval negado. O Financeiro foi avisado pelo painel.' : acao.tipo === 'recusar' ? 'Despesa recusada. Quem pediu pode corrigir e reenviar.' : 'Pagamento registrado.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={acao.tipo === 'negar_aval' ? 'Negar aval' : acao.tipo === 'recusar' ? 'Recusar despesa' : 'Registrar pagamento'} onClose={() => !busy && onClose()} base={<>
      <button className="btn" onClick={onClose} disabled={busy}>Voltar</button>
      <button className={'btn ' + (acao.tipo === 'recusar' ? 'perigo' : 'primario')} onClick={ok} disabled={busy}>{acao.tipo === 'negar_aval' ? 'Negar aval' : acao.tipo === 'recusar' ? 'Recusar' : 'Confirmar pagamento'}</button>
    </>}>
      <p style={{ marginTop: 0 }}><b>{acao.d.descricao}</b> · {fmtMoney(Number(acao.d.valor))}</p>
      {acao.tipo === 'negar_aval' ? (
        <Campo label="Motivo (o Financeiro vai ver)"><textarea rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: renegociar o valor; deixar para o próximo mês" /></Campo>
      ) : acao.tipo === 'recusar' ? (
        <Campo label="Motivo (quem pediu vai ver)"><textarea rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: falta a nota fiscal; valor acima do orçado" /></Campo>
      ) : (
        <div className="grade g2">
          <Campo label="Data do pagamento"><input type="date" max={todayIso()} value={data} onChange={(e) => setData(e.target.value)} /></Campo>
          <Campo label="Forma"><select value={forma} onChange={(e) => setForma(e.target.value)}>{FORMAS_PAGAMENTO.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        </div>
      )}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

/* ============================ FORNECEDORES ============================ */
function ListaFornecedores({ u, fornecedores, despesas }: { u: UsuarioEquipe; fornecedores: Fornecedor[]; despesas: Despesa[] }) {
  const [tipo, setTipo] = useState<'' | TipoFornecedor>('');
  const [busca, setBusca] = useState('');
  const [inativos, setInativos] = useState(false);
  const [edit, setEdit] = useState<Partial<Fornecedor> | null>(null);
  const pode = cadastraFornecedor(u);
  const ano = todayIso().slice(0, 4);
  const pagoAno = (id: string) => somaValor(despesas.filter((d) => d.fornecedor_id === id && d.status === 'paga' && d.pago_em?.startsWith(ano)));
  const q = busca.trim().toLowerCase();
  const lista = fornecedores
    .filter((f) => (inativos || f.ativo) && (!tipo || f.tipo === tipo))
    .filter((f) => !q || [f.nome, f.documento, f.categoria, f.contato].join(' ').toLowerCase().includes(q))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  return (
    <>
      <div className="desp-topo">
        <Campo label="Tipo"><select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}><option value="">Todos</option>{(Object.keys(TIPOS_FORNECEDOR) as TipoFornecedor[]).map((t) => <option key={t} value={t}>{TIPOS_FORNECEDOR[t]}</option>)}</select></Campo>
        <div className="crm-busca desp-busca"><Search size={15} /><input aria-label="Buscar fornecedor" placeholder="Buscar nome, CPF/CNPJ ou ramo" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {pode && <button className="btn primario" onClick={() => setEdit({ tipo: tipo || 'fornecedor', ativo: true })}><Plus size={16} /> Cadastrar</button>}
      </div>
      <label className="check peq-txt" style={{ margin: '0 0 10px' }}><input type="checkbox" checked={inativos} onChange={(e) => setInativos(e.target.checked)} /> Mostrar inativos</label>
      <div className="bloco desp-bloco">
        {!lista.length ? <p className="muted">Nenhum cadastro encontrado.</p> : (
          <div className="forn-lista">
            {lista.map((f) => (
              <button type="button" key={f.id} className={'forn-item' + (f.ativo ? '' : ' inativo')} onClick={() => setEdit(f)}>
                <span className="forn-nome"><b>{f.nome}</b><span className="tag">{TIPOS_FORNECEDOR[f.tipo]}</span>{!f.ativo && <span className="tag vermelho">Inativo</span>}</span>
                <small className="muted">{[f.categoria, f.documento, f.telefone ? maskPhone(f.telefone) : ''].filter(Boolean).join(' · ') || 'Sem dados complementares'}</small>
                <small className="forn-total">Pago em {ano}: <b>{fmtMoney(pagoAno(f.id))}</b></small>
              </button>
            ))}
          </div>
        )}
      </div>
      {edit && <FornecedorForm u={u} inicial={edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function FornecedorForm({ u, inicial, onClose }: { u: UsuarioEquipe; inicial: Partial<Fornecedor>; onClose: (novo?: Fornecedor) => void }) {
  const [f, setF] = useState<Partial<Fornecedor>>(inicial);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const pode = cadastraFornecedor(u);
  const up = (v: Partial<Fornecedor>) => setF((x) => ({ ...x, ...v }));
  const salvar = async () => {
    if (busy || !pode) return;
    setErro('');
    if (!f.nome?.trim() || f.nome.trim().length < 2) return setErro('Informe o nome ou a razão social.');
    const doc = (f.documento || '').replace(/\D/g, '');
    if (doc && doc.length !== 11 && doc.length !== 14) return setErro('CPF deve ter 11 dígitos e CNPJ 14.');
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setErro('Confira o e-mail.');
    setBusy(true);
    try {
      const salvo = await save('fornecedores', { id: f.id, tipo: f.tipo || 'fornecedor', nome: f.nome.trim(), documento: f.documento?.trim() || null, categoria: f.categoria?.trim() || '', contato: f.contato?.trim() || null, telefone: (f.telefone || '').replace(/\D/g, '') || null, email: f.email?.trim() || null, chave_pix: f.chave_pix?.trim() || null, observacao: f.observacao?.trim() || null, ativo: f.ativo !== false }, u.nome);
      flash('Cadastro salvo.');
      onClose(salvo as unknown as Fornecedor);
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Modal titulo={f.id ? f.nome || 'Cadastro' : 'Novo fornecedor ou prestador'} onClose={() => !busy && onClose()} base={<>
      <button className="btn" onClick={() => onClose()} disabled={busy}>Fechar</button>
      {pode && <button className="btn primario" onClick={salvar} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button>}
    </>}>
      <fieldset className="grade" disabled={!pode || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <Campo label="Tipo"><select value={f.tipo} onChange={(e) => up({ tipo: e.target.value as TipoFornecedor })}>{(Object.keys(TIPOS_FORNECEDOR) as TipoFornecedor[]).map((t) => <option key={t} value={t}>{TIPOS_FORNECEDOR[t]}</option>)}</select></Campo>
        <Campo label={f.tipo === 'funcionario' ? 'Nome completo *' : 'Nome / razão social *'}><input maxLength={180} value={f.nome || ''} onChange={(e) => up({ nome: e.target.value })} /></Campo>
        <div className="grade g2">
          <Campo label={f.tipo === 'funcionario' ? 'CPF' : 'CNPJ ou CPF'}><input inputMode="numeric" maxLength={20} value={f.documento || ''} onChange={(e) => up({ documento: e.target.value })} /></Campo>
          <Campo label={f.tipo === 'funcionario' ? 'Cargo / função' : 'Ramo de atividade'}><input maxLength={120} value={f.categoria || ''} onChange={(e) => up({ categoria: e.target.value })} /></Campo>
        </div>
        <div className="grade g2">
          <Campo label="Pessoa de contato"><input maxLength={120} value={f.contato || ''} onChange={(e) => up({ contato: e.target.value })} /></Campo>
          <Campo label="Telefone / WhatsApp"><input type="tel" maxLength={20} value={f.telefone ? maskPhone(f.telefone) : ''} onChange={(e) => up({ telefone: e.target.value })} /></Campo>
        </div>
        <div className="grade g2">
          <Campo label="E-mail"><input type="email" maxLength={160} value={f.email || ''} onChange={(e) => up({ email: e.target.value })} /></Campo>
          <Campo label="Chave Pix para pagamento"><input maxLength={140} value={f.chave_pix || ''} onChange={(e) => up({ chave_pix: e.target.value })} /></Campo>
        </div>
        <Campo label="Observação"><textarea rows={2} maxLength={1000} value={f.observacao || ''} onChange={(e) => up({ observacao: e.target.value })} /></Campo>
        <label className="check"><input type="checkbox" checked={f.ativo !== false} onChange={(e) => up({ ativo: e.target.checked })} /> Cadastro ativo</label>
      </fieldset>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

/* ============================ RELATÓRIO ============================ */
function Relatorio({ u, despesas, porId }: { u: UsuarioEquipe; despesas: Despesa[]; porId: Map<string, Fornecedor> }) {
  const [modo, setModo] = useState<'mes' | 'ano'>('mes');
  const [mes, setMes] = useState(todayIso().slice(0, 7));
  const [ano, setAno] = useState(todayIso().slice(0, 4));
  const [regime, setRegime] = useState<'competencia' | 'caixa'>('competencia');
  const [detalhe, setDetalhe] = useState(false);
  const prefixo = modo === 'mes' ? mes : ano;
  const anterior = modo === 'mes' ? mesMais(mes, -1) : String(Number(ano) - 1);
  const entra = (d: Despesa, p: string) => regime === 'caixa' ? d.status === 'paga' && !!d.pago_em?.startsWith(p) : (d.status === 'aprovada' || d.status === 'paga') && d.competencia?.startsWith(p);
  const atual = despesas.filter((d) => entra(d, prefixo));
  const ant = despesas.filter((d) => entra(d, anterior));
  const total = somaValor(atual);
  const totalAnt = somaValor(ant);
  const grupos = PLANO_DESPESAS.map((g) => {
    const cats = g.categorias.map((c) => ({ c, v: somaValor(atual.filter((d) => d.categoria === c)), a: somaValor(ant.filter((d) => d.categoria === c)) })).filter((x) => x.v || x.a);
    const fora = atual.filter((d) => d.grupo === g.grupo && !g.categorias.includes(d.categoria));
    if (fora.length) cats.push({ c: 'Outros', v: somaValor(fora), a: 0 });
    return { g: g.grupo, v: cats.reduce((s, x) => s + x.v, 0), a: cats.reduce((s, x) => s + x.a, 0), cats };
  }).filter((g) => g.v || g.a);
  const fornecedoresTop = [...atual.reduce((m, d) => { const k = d.fornecedor_id || ''; m.set(k, (m.get(k) || 0) + Number(d.valor)); return m; }, new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]).slice(0, 8);
  const meses = modo === 'ano' ? Array.from({ length: 12 }, (_, i) => { const m = `${ano}-${String(i + 1).padStart(2, '0')}`; return { m, v: somaValor(despesas.filter((d) => entra(d, m))) }; }) : [];
  const maxMes = Math.max(1, ...meses.map((x) => x.v));
  const pend = despesas.filter((d) => d.status === 'aguardando' && d.competencia?.startsWith(prefixo));
  const var_ = (v: number, a: number) => (a ? ((v - a) / a) * 100 : null);
  const periodo = modo === 'mes' ? mesLabel(mes) : 'ano de ' + ano;
  const exportar = () => {
    const wb = XLSX.utils.book_new();
    const resumo: (string | number)[][] = [[ORG.nome], ['Relatório de despesas · ' + periodo + ' · ' + (regime === 'caixa' ? 'regime de caixa (pagas)' : 'por competência (aprovadas e pagas)')], [], ['Grupo', 'Categoria', 'Valor', '% do total', 'Período anterior']];
    grupos.forEach((g) => { g.cats.forEach((c) => resumo.push([g.g, c.c, c.v, total ? Math.round((c.v / total) * 1000) / 10 : 0, c.a])); resumo.push([g.g, 'Subtotal', g.v, total ? Math.round((g.v / total) * 1000) / 10 : 0, g.a]); });
    resumo.push([], ['', 'TOTAL', total, 100, totalAnt]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumo), 'Resumo');
    const linhas = atual.map((d) => ({ Competência: d.competencia?.slice(0, 7), Descrição: d.descricao, Tipo: d.tipo, Grupo: d.grupo, Categoria: d.categoria, Fornecedor: porId.get(d.fornecedor_id ?? '')?.nome ?? '', Valor: Number(d.valor), Vencimento: d.vencimento ?? '', Situação: STATUS_DESPESA[d.status].nome, 'Pago em': d.pago_em ?? '', 'Nota/Documento': d.documento_ref ?? '', 'Lançada por': d.solicitado_por ?? '', 'Aprovada por': d.aprovado_por ?? '' }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(linhas), 'Lançamentos');
    XLSX.writeFile(wb, `despesas-${prefixo}.xlsx`);
  };
  return (
    <>
      <div className="desp-topo no-print">
        <div className="seg"><button className={modo === 'mes' ? 'ativo' : ''} onClick={() => setModo('mes')}>Mensal</button><button className={modo === 'ano' ? 'ativo' : ''} onClick={() => setModo('ano')}>Anual</button></div>
        {modo === 'mes' ? <Campo label="Mês"><input type="month" value={mes} onChange={(e) => setMes(e.target.value)} /></Campo> : <Campo label="Ano"><input type="number" min="2020" max="2100" value={ano} onChange={(e) => setAno(e.target.value)} /></Campo>}
        <Campo label="Considerar"><select value={regime} onChange={(e) => setRegime(e.target.value as typeof regime)}><option value="competencia">Competência (aprovadas e pagas)</option><option value="caixa">Caixa (pagas no período)</option></select></Campo>
        <span className="linha" style={{ gap: 6 }}>
          <button className="btn" onClick={() => window.print()}><Printer size={15} /> Imprimir / PDF</button>
          <button className="btn" onClick={exportar}><Download size={15} /> Excel</button>
        </span>
      </div>
      <section className="bloco relatorio-despesas">
        <header className="rel-cabecalho">
          <div><small>{ORG.nome}</small><h2>Relatório de despesas</h2><p>{periodo[0].toUpperCase() + periodo.slice(1)} · {regime === 'caixa' ? 'regime de caixa: despesas pagas no período' : 'por competência: despesas aprovadas e pagas'}</p></div>
          <div className="rel-total"><small>Total do período</small><b>{fmtMoney(total)}</b>{totalAnt > 0 && <span className={total > totalAnt ? 'sobe' : 'desce'}>{(var_(total, totalAnt)! >= 0 ? '+' : '') + var_(total, totalAnt)!.toFixed(1)}% sobre {modo === 'mes' ? 'o mês anterior' : 'o ano anterior'}</span>}</div>
        </header>
        {pend.length > 0 && <p className="rel-aviso no-print"><Clock size={14} /> {pend.length} despesa(s) de {fmtMoney(somaValor(pend))} aguardando aprovação não entram no relatório.</p>}
        {modo === 'ano' && (
          <div className="rel-meses" aria-label="Despesas por mês">
            {meses.map((x) => <div key={x.m} className="rel-mes"><i style={{ height: Math.max(2, (x.v / maxMes) * 100) + '%' }} title={fmtMoney(x.v)} /><small>{new Date(x.m + '-15T12:00:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</small></div>)}
          </div>
        )}
        {!grupos.length ? <p className="muted">Nenhuma despesa {regime === 'caixa' ? 'paga' : 'aprovada'} no período.</p> : (
          <div className="tabela-wrap">
            <table className="tabela rel-tabela">
              <thead><tr><th>Grupo / categoria</th><th className="num">Valor</th><th className="num">% do total</th><th className="num">{modo === 'mes' ? 'Mês anterior' : 'Ano anterior'}</th></tr></thead>
              <tbody>
                {grupos.map((g) => (
                  <GrupoLinhas key={g.g} g={g} total={total} />
                ))}
              </tbody>
              <tfoot><tr><td>Total geral</td><td className="num">{fmtMoney(total)}</td><td className="num">100%</td><td className="num">{fmtMoney(totalAnt)}</td></tr></tfoot>
            </table>
          </div>
        )}
        {fornecedoresTop.length > 0 && (
          <div className="rel-forn">
            <h3>Maiores favorecidos</h3>
            {fornecedoresTop.map(([id, v]) => (
              <div key={id || 'sem'} className="especial-mes"><div className="linha entre"><span>{porId.get(id)?.nome ?? 'Sem fornecedor informado'}</span><b>{fmtMoney(v)}</b></div><div className="especial-barra"><i style={{ width: (v / Math.max(1, fornecedoresTop[0][1])) * 100 + '%' }} /></div></div>
            ))}
          </div>
        )}
        <label className="check peq-txt no-print" style={{ marginTop: 14 }}><input type="checkbox" checked={detalhe} onChange={(e) => setDetalhe(e.target.checked)} /> Incluir a lista detalhada de lançamentos</label>
        {detalhe && atual.length > 0 && (
          <div className="tabela-wrap rel-detalhe">
            <table className="tabela">
              <thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Favorecido</th><th className="num">Valor</th></tr></thead>
              <tbody>{[...atual].sort((a, b) => String(a.pago_em || a.vencimento || a.competencia).localeCompare(String(b.pago_em || b.vencimento || b.competencia))).map((d) => <tr key={d.id}><td>{fmtDate(d.pago_em || d.vencimento || d.competencia)}</td><td>{d.descricao}{d.documento_ref ? <small className="muted"> · {d.documento_ref}</small> : null}</td><td>{d.categoria}</td><td>{porId.get(d.fornecedor_id ?? '')?.nome ?? '—'}</td><td className="num">{fmtMoney(Number(d.valor))}</td></tr>)}</tbody>
            </table>
          </div>
        )}
        <footer className="rel-rodape">Gerado em {new Date().toLocaleString('pt-BR')} por {u.nome}. Relatório gerencial; não substitui a escrituração contábil nem o parecer do Conselho Fiscal.</footer>
      </section>
    </>
  );
}

function GrupoLinhas({ g, total }: { g: { g: string; v: number; a: number; cats: { c: string; v: number; a: number }[] }; total: number }) {
  return (
    <>
      <tr className="rel-grupo"><td>{g.g}</td><td className="num">{fmtMoney(g.v)}</td><td className="num">{total ? ((g.v / total) * 100).toFixed(1) + '%' : '—'}</td><td className="num">{fmtMoney(g.a)}</td></tr>
      {g.cats.map((c) => <tr key={c.c} className="rel-cat"><td>{c.c}</td><td className="num">{fmtMoney(c.v)}</td><td className="num">{total ? ((c.v / total) * 100).toFixed(1) + '%' : '—'}</td><td className="num">{fmtMoney(c.a)}</td></tr>)}
    </>
  );
}
