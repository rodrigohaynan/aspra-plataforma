import { useState } from 'react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { STATUS_JURIDICO, type PedidoJuridico, type Sugestao } from '../lib/atendimento';
import { campoParaIso, errMsg, fmtDate, fmtTime, isoParaCampo, maskPhone } from '../lib/format';
import { atualizar, useTable } from '../lib/store';
import type { Associado } from '../lib/types';
import { Barra } from './Layout';

const nomeDe = (as: Associado[], id: string) => as.find((a) => a.id === id)?.nome ?? 'Associado';

/** Pedidos de atendimento feitos na Área do Associado. Só o setor Jurídico (e o administrador) vê. */
export function PedidosJuridico() {
  const { rows, loading, error } = useTable<PedidoJuridico>('juridico_pedidos');
  const { rows: associados } = useTable<Associado>('associados');
  const [verTodos, setVerTodos] = useState(false);
  const [edit, setEdit] = useState<PedidoJuridico | null>(null);
  const aberto = (p: PedidoJuridico) => p.status === 'solicitado' || p.status === 'agendado';
  const lista = rows.filter((p) => verTodos || aberto(p)).sort((a, b) => Number(aberto(b)) - Number(aberto(a)) || a.criado_em.localeCompare(b.criado_em));
  return (
    <>
      <Barra titulo="Atendimentos jurídicos" sub="Pedidos feitos pelos associados. O associado vê só o próprio pedido e a sua resposta." />
      <div className="seg desp-filtro"><button className={!verTodos ? 'ativo' : ''} onClick={() => setVerTodos(false)}>Em andamento</button><button className={verTodos ? 'ativo' : ''} onClick={() => setVerTodos(true)}>Todos</button></div>
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Nenhum pedido.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((p) => {
              const [nome, cor] = STATUS_JURIDICO[p.status];
              return (
                <li key={p.id}>
                  <span><b>{nomeDe(associados, p.associado_id)}</b><small className="muted">{p.assunto} · pedido em {fmtDate(p.criado_em)}{p.agendado_para && p.status === 'agendado' ? ` · agendado para ${fmtDate(p.agendado_para)} às ${fmtTime(p.agendado_para)}` : ''}</small></span>
                  <span className="aa-lista-lado"><span className={'tag ' + cor}>{nome}</span><button className="btn peq" onClick={() => setEdit(p)}>Abrir</button></span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {edit && <Atender p={edit} a={associados.find((x) => x.id === edit.associado_id)} onClose={() => setEdit(null)} />}
    </>
  );
}

function Atender({ p, a, onClose }: { p: PedidoJuridico; a?: Associado; onClose: () => void }) {
  const [f, setF] = useState({ status: p.status, quando: p.agendado_para ? isoParaCampo(p.agendado_para) : '', atendente: p.atendente ?? '', resposta: p.resposta ?? '' });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    const agendado_para = campoParaIso(f.quando);
    if (f.status === 'agendado' && !agendado_para) return setErro('Informe o dia e o horário do atendimento.');
    setBusy(true); setErro('');
    try { await atualizar('juridico_pedidos', p.id, { status: f.status, agendado_para, atendente: f.atendente.trim() || null, resposta: f.resposta.trim() || null }); flash('Pedido atualizado. O associado já vê a mudança.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={p.assunto} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <p style={{ marginTop: 0 }}><b>{a?.nome ?? 'Associado'}</b>{a?.telefone ? ' · ' + maskPhone(a.telefone) : ''}</p>
      {p.descricao && <p style={{ whiteSpace: 'pre-line' }}>{p.descricao}</p>}
      {p.preferencia && <p className="muted peq-txt">Preferência de horário: {p.preferencia}</p>}
      <div className="grade g2">
        <Campo label="Situação"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as PedidoJuridico['status'] })}>{Object.entries(STATUS_JURIDICO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo label="Dia e horário"><input type="datetime-local" value={f.quando} onChange={(e) => setF({ ...f, quando: e.target.value, status: e.target.value && f.status === 'solicitado' ? 'agendado' : f.status })} /></Campo>
        <Campo label="Quem vai atender" className="col2"><input maxLength={120} value={f.atendente} onChange={(e) => setF({ ...f, atendente: e.target.value })} /></Campo>
        <Campo label="Resposta ao associado" className="col2" dica="O associado lê este texto. Não coloque anotações internas aqui."><textarea rows={3} maxLength={2000} value={f.resposta} onChange={(e) => setF({ ...f, resposta: e.target.value })} /></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

/** Sugestões e elogios enviados pela Área do Associado. */
export function SugestoesAdmin() {
  const { rows, loading, error } = useTable<Sugestao>('sugestoes');
  const { rows: associados } = useTable<Associado>('associados');
  const [resp, setResp] = useState<Sugestao | null>(null);
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const gravar = async (id: string, campos: Record<string, unknown>, aviso: string) => {
    if (busy) return;
    setBusy(true);
    try { await atualizar('sugestoes', id, campos); flash(aviso); setResp(null); } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  const lista = [...rows].sort((a, b) => Number(a.lida) - Number(b.lida) || b.criado_em.localeCompare(a.criado_em));
  return (
    <>
      <Barra titulo="Sugestões e elogios" sub="Mensagens dos associados para a diretoria." />
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Nenhuma mensagem ainda.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((s) => (
              <li key={s.id}>
                <span><b>{nomeDe(associados, s.associado_id)}</b><small className="muted">{fmtDate(s.criado_em)}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + (s.tipo === 'elogio' ? 'ouro' : 'azul')}>{s.tipo === 'elogio' ? 'Elogio' : 'Sugestão'}</span><span className={'tag ' + (s.resposta ? 'verde' : '')}>{s.resposta ? 'Respondida' : s.lida ? 'Lida' : 'Nova'}</span></span>
                <p>{s.texto}</p>
                {s.resposta && <p className="aa-resposta"><b>{s.respondido_por ?? 'Diretoria'}:</b> {s.resposta}</p>}
                <span className="linha">{!s.lida && <button className="btn peq" disabled={busy} onClick={() => gravar(s.id, { lida: true }, 'Marcada como lida.')}>Marcar como lida</button>}<button className="btn peq" onClick={() => { setResp(s); setTexto(s.resposta ?? ''); }}>{s.resposta ? 'Editar resposta' : 'Responder'}</button></span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {resp && (
        <Modal titulo="Responder" onClose={() => !busy && setResp(null)} base={<><button className="btn" disabled={busy} onClick={() => setResp(null)}>Voltar</button><button className="btn primario" disabled={busy || !texto.trim()} onClick={() => gravar(resp.id, { resposta: texto.trim(), lida: true }, 'Resposta enviada.')}>Enviar resposta</button></>}>
          <p style={{ marginTop: 0 }}>{resp.texto}</p>
          <Campo label="Resposta" dica="Aparece na Área do Associado."><textarea rows={4} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
        </Modal>
      )}
    </>
  );
}
