import { useMemo, useState } from 'react';
import { Check, FileUp, Plus, QrCode, Search } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { baixarFolha, FORMA_MENSALIDADE, nomeMes, situacaoMensalidade, type Mensalidade, type PagamentoConfig } from '../lib/atendimento';
import { errMsg, fmtDate, fmtMoney, normName, todayIso } from '../lib/format';
import { aprovaDespesa } from '../lib/financas';
import { regraMensalidade } from '../lib/mensalidade';
import { atualizar, inserirVarios, linkBoleto, uploadBoleto, useFiltrado, useTable } from '../lib/store';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

type Filtro = 'todas' | 'em_aberto' | 'paga' | 'isenta';
const NOMES: Record<Filtro, string> = { todas: 'Todas', em_aberto: 'Em aberto', paga: 'Pagas', isenta: 'Isentas' };
const POR_VEZ = 60;

export function Mensalidades({ u }: { u: UsuarioEquipe }) {
  const [mes, setMes] = useState(todayIso().slice(0, 7));
  const competencia = mes + '-01';
  const { rows, loading, error } = useFiltrado<Mensalidade>('mensalidades', 'competencia', mes ? competencia : undefined);
  const { rows: associados } = useTable<Associado>('associados');
  const { rows: cfgs } = useTable<PagamentoConfig>('pagamento_config');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busca, setBusca] = useState('');
  const [mostrar, setMostrar] = useState(POR_VEZ);
  const [janela, setJanela] = useState<'lancar' | 'folha' | 'pix' | null>(null);
  const [edit, setEdit] = useState<Mensalidade | null>(null);
  const pode = aprovaDespesa(u);
  const nomes = useMemo(() => new Map(associados.map((a) => [a.id, a.nome])), [associados]);
  const jaTem = new Set(rows.map((m) => m.associado_id));
  const faltam = associados.filter((a) => (a.situacao === 'ativo' || a.situacao === 'inadimplente') && !jaTem.has(a.id));
  const folhaAberta = rows.filter((m) => m.forma === 'econsig' && m.situacao === 'em_aberto');
  const lista = rows
    .filter((m) => (filtro === 'todas' || m.situacao === filtro) && normName(nomes.get(m.associado_id) ?? '').includes(normName(busca)))
    .sort((a, b) => (nomes.get(a.associado_id) ?? '').localeCompare(nomes.get(b.associado_id) ?? ''));
  const total = (s: Filtro) => rows.filter((m) => m.situacao === s);
  return (
    <>
      <Barra titulo="Mensalidades" sub="Mês, valor e situação de cada associado. O associado vê só as dele.">
        {pode && <button className="btn" onClick={() => setJanela('pix')}><QrCode size={16} /> Dados do Pix</button>}
        {pode && <button className="btn primario" disabled={loading || !mes} onClick={() => setJanela('lancar')}><Plus size={16} /> Lançar o mês</button>}
      </Barra>
      {pode && cfgs.length > 0 && !cfgs[0].pix_chave && <p className="bloco peq-txt" style={{ marginBottom: 14 }}>A chave Pix da associação ainda não foi cadastrada. Enquanto isso, o associado vê o aviso para falar com a secretaria. <button className="btn link" onClick={() => setJanela('pix')}>Cadastrar agora</button></p>}
      <div className="desp-topo">
        <Campo label="Mês"><input type="month" value={mes} onChange={(e) => { setMes(e.target.value); setMostrar(POR_VEZ); }} /></Campo>
        <div className="crm-busca desp-busca"><Search size={15} /><input aria-label="Buscar associado" placeholder="Buscar associado" value={busca} onChange={(e) => setBusca(e.target.value)} /></div>
        {pode && folhaAberta.length > 0 && <button className="btn" onClick={() => setJanela('folha')}><Check size={16} /> Baixar folha ({folhaAberta.length})</button>}
      </div>
      <div className="seg desp-filtro">{(Object.keys(NOMES) as Filtro[]).map((s) => <button key={s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>{NOMES[s]} ({s === 'todas' ? rows.length : total(s).length})</button>)}</div>
      <div className="bloco">
        <p className="muted peq-txt" style={{ marginTop: 0 }}>Recebido: <b>{fmtMoney(total('paga').reduce((s, m) => s + Number(m.valor), 0))}</b> · Em aberto: <b>{fmtMoney(total('em_aberto').reduce((s, m) => s + Number(m.valor), 0))}</b></p>
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>{rows.length ? 'Ninguém neste filtro.' : 'Nenhuma mensalidade lançada neste mês.'}</Vazio> : (
          <ul className="aa-lista">
            {lista.slice(0, mostrar).map((m) => {
              const [nome, cor] = situacaoMensalidade(m);
              return (
                <li key={m.id}>
                  <span><b>{nomes.get(m.associado_id) ?? 'Associado'}</b><small className="muted">{FORMA_MENSALIDADE[m.forma]}{m.pago_em ? ' · paga em ' + fmtDate(m.pago_em) : m.vencimento ? ' · vence em ' + fmtDate(m.vencimento) : ''}{m.boleto ? ' · boleto anexado' : m.forma === 'boleto' && m.situacao === 'em_aberto' ? ' · falta anexar o boleto' : ''}</small></span>
                  <span className="aa-lista-lado"><b>{fmtMoney(Number(m.valor))}</b><span className={'tag ' + cor}>{nome}</span>{pode && <button className="btn peq" onClick={() => setEdit(m)}>Abrir</button>}</span>
                </li>
              );
            })}
          </ul>
        )}
        {lista.length > mostrar && <button className="btn" onClick={() => setMostrar(mostrar + POR_VEZ)}>Mostrar mais ({lista.length - mostrar})</button>}
      </div>
      {janela === 'lancar' && <Lancar faltam={faltam} competencia={competencia} u={u} onClose={() => setJanela(null)} />}
      {janela === 'folha' && <Folha abertas={folhaAberta} competencia={competencia} onClose={() => setJanela(null)} />}
      {janela === 'pix' && <Pix cfg={cfgs[0]} onClose={() => setJanela(null)} />}
      {edit && <Editar m={edit} nome={nomes.get(edit.associado_id) ?? 'Associado'} onClose={() => setEdit(null)} />}
    </>
  );
}

function Lancar({ faltam, competencia, u, onClose }: { faltam: Associado[]; competencia: string; u: UsuarioEquipe; onClose: () => void }) {
  const [venc, setVenc] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const linhas = faltam.map((a) => {
    const r = regraMensalidade(a);
    return { associado_id: a.id, competencia, valor: Number(r.mensalidade ?? a.mensalidade), forma: r.forma_pagamento ?? 'econsig', situacao: 'em_aberto', vencimento: r.forma_pagamento !== 'econsig' && venc ? venc : null };
  }).filter((l) => l.valor > 0);
  const lancar = async () => {
    if (busy) return;
    setBusy(true); setErro('');
    try { const n = await inserirVarios('mensalidades', linhas, u.nome); flash(`${n} mensalidades lançadas.`); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={'Lançar ' + nomeMes(competencia)} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy || !linhas.length} onClick={lancar}>{busy ? 'Lançando…' : `Lançar ${linhas.length}`}</button></>}>
      <p style={{ marginTop: 0 }}>{linhas.length ? <>Serão criadas <b>{linhas.length}</b> mensalidades em aberto, com o valor e a forma de pagamento do cadastro. Quem já tem lançamento neste mês não é repetido.</> : 'Todos os associados ativos já têm lançamento neste mês.'}</p>
      <Campo label="Vencimento para Pix e boleto (opcional)" dica="Desconto em folha fica sem vencimento."><input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} /></Campo>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function Folha({ abertas, competencia, onClose }: { abertas: Mensalidade[]; competencia: string; onClose: () => void }) {
  const [data, setData] = useState(todayIso());
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const ok = async () => {
    if (busy) return;
    if (!data || data > todayIso()) return setErro('Informe a data do repasse (não pode ser futura).');
    setBusy(true); setErro('');
    try { await baixarFolha(competencia, data, abertas); flash('Baixa da folha registrada.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo="Baixar mensalidades em folha" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={ok}>{busy ? 'Salvando…' : 'Confirmar baixa'}</button></>}>
      <p style={{ marginTop: 0 }}>As <b>{abertas.length}</b> mensalidades em folha ainda abertas em {nomeMes(competencia)} ficam como pagas. Se alguém não foi descontado, abra o nome depois e volte para "Em aberto".</p>
      <Campo label="Data do repasse"><input type="date" max={todayIso()} value={data} onChange={(e) => setData(e.target.value)} /></Campo>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function Pix({ cfg, onClose }: { cfg?: PagamentoConfig; onClose: () => void }) {
  const [f, setF] = useState({ pix_chave: cfg?.pix_chave ?? '', pix_titular: cfg?.pix_titular ?? '', instrucao: cfg?.instrucao ?? '' });
  const [busy, setBusy] = useState(false);
  const salvar = async () => {
    if (busy) return;
    setBusy(true);
    try { await atualizar('pagamento_config', 1, { pix_chave: f.pix_chave.trim(), pix_titular: f.pix_titular.trim(), instrucao: f.instrucao.trim() }); flash('Dados do Pix salvos.'); onClose(); }
    catch (e) { flash(errMsg(e), true); setBusy(false); }
  };
  return (
    <Modal titulo="Pix da associação" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="grade">
        <Campo label="Chave Pix" dica="Confira duas vezes: é para esta chave que o associado vai pagar."><input maxLength={140} value={f.pix_chave} onChange={(e) => setF({ ...f, pix_chave: e.target.value })} /></Campo>
        <Campo label="Nome que aparece no banco"><input maxLength={120} value={f.pix_titular} onChange={(e) => setF({ ...f, pix_titular: e.target.value })} /></Campo>
        <Campo label="Orientação ao associado (opcional)"><textarea rows={2} maxLength={300} value={f.instrucao} onChange={(e) => setF({ ...f, instrucao: e.target.value })} placeholder="Ex.: envie o comprovante para a secretaria" /></Campo>
      </div>
      {cfg?.atualizado_por && <p className="muted peq-txt">Última alteração por {cfg.atualizado_por} em {fmtDate(cfg.atualizado_em ?? undefined)}.</p>}
    </Modal>
  );
}

function Editar({ m, nome, onClose }: { m: Mensalidade; nome: string; onClose: () => void }) {
  const [f, setF] = useState({ valor: String(m.valor), situacao: m.situacao, forma: m.forma, vencimento: m.vencimento ?? '', pago_em: m.pago_em ?? todayIso() });
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    const valor = Number(f.valor);
    if (!(valor > 0)) return setErro('Informe um valor maior que zero.');
    if (f.situacao === 'paga' && (!f.pago_em || f.pago_em > todayIso())) return setErro('Informe a data do pagamento (não pode ser futura).');
    setBusy(true); setErro('');
    try {
      const boleto = arquivo ? await uploadBoleto(arquivo, m.associado_id) : m.boleto ?? null;
      await atualizar('mensalidades', m.id, { valor: Math.round(valor * 100) / 100, situacao: f.situacao, forma: f.forma, vencimento: f.vencimento || null, pago_em: f.situacao === 'paga' ? f.pago_em : null, boleto });
      flash('Mensalidade salva.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  const abrir = async () => { try { window.open(await linkBoleto(m.boleto!), '_blank', 'noopener'); } catch (e) { flash(errMsg(e), true); } };
  return (
    <Modal titulo={nomeMes(m.competencia)} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <p style={{ marginTop: 0 }}><b>{nome}</b></p>
      <div className="grade g2">
        <Campo label="Situação"><select value={f.situacao} onChange={(e) => setF({ ...f, situacao: e.target.value as Mensalidade['situacao'] })}><option value="em_aberto">Em aberto</option><option value="paga">Paga</option><option value="isenta">Isenta</option></select></Campo>
        <Campo label="Valor (R$)"><input type="number" min="0.01" step="0.01" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Campo>
        <Campo label="Forma de pagamento"><select value={f.forma} onChange={(e) => setF({ ...f, forma: e.target.value as Mensalidade['forma'] })}>{Object.entries(FORMA_MENSALIDADE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Campo>
        {f.situacao === 'paga'
          ? <Campo label="Paga em"><input type="date" max={todayIso()} value={f.pago_em} onChange={(e) => setF({ ...f, pago_em: e.target.value })} /></Campo>
          : <Campo label="Vencimento"><input type="date" value={f.vencimento} onChange={(e) => setF({ ...f, vencimento: e.target.value })} /></Campo>}
      </div>
      <div className="linha" style={{ marginTop: 14 }}>
        <label className="btn"><FileUp size={16} /> {m.boleto || arquivo ? 'Trocar boleto (PDF)' : 'Anexar boleto (PDF)'}<input type="file" accept="application/pdf" hidden disabled={busy} onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); }} /></label>
        {arquivo ? <small>{arquivo.name}</small> : m.boleto && <button className="btn link" onClick={abrir}>Ver boleto atual</button>}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
