import { useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, Plus } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import {
  cuidaAlojamento, diarias, fechadoEm, hospedesEm, ocupa, somaDias, STATUS_RESERVA, vagasLivres, valorReserva,
  type AlojConfig, type Bloqueio, type Quarto, type Reserva,
} from '../lib/alojamento';
import { errMsg, fmtDate, fmtMoney, maskPhone, onlyDigits, todayIso, waLink } from '../lib/format';
import { atualizar, inserirVarios, remove, save, useTable } from '../lib/store';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

type Aba = 'reservas' | 'mapa' | 'quartos' | 'regras';
const DIAS_MAPA = 14;
const pessoasTxt = (n: number) => `${n} pessoa${n > 1 ? 's' : ''}`;
const valorTxt = (v?: number | null) => (v === null || v === undefined ? 'valor a definir' : Number(v) === 0 ? 'sem custo' : fmtMoney(Number(v)));

/** Alojamento: pedidos dos associados, mapa de ocupação, quartos e regras. */
export function Alojamento({ u }: { u: UsuarioEquipe }) {
  const { rows: reservas, loading, error } = useTable<Reserva>('alojamento_reservas');
  const { rows: quartos, error: erroQ } = useTable<Quarto>('alojamento_quartos');
  const { rows: bloqueios } = useTable<Bloqueio>('alojamento_bloqueios');
  const { rows: cfgs } = useTable<AlojConfig>('alojamento_config');
  const cfg = cfgs[0];
  const [aba, setAba] = useState<Aba>('reservas');
  const [antigas, setAntigas] = useState(false);
  const [edit, setEdit] = useState<Partial<Reserva> | null>(null);
  const [quarto, setQuarto] = useState<Partial<Quarto> | null>(null);
  const [fechar, setFechar] = useState(false);
  const emUso = quartos.filter((q) => q.ativo);
  const pedidos = reservas.filter((r) => r.status === 'solicitada').sort((a, b) => a.criado_em.localeCompare(b.criado_em));
  const marcadas = reservas.filter(ocupa).sort((a, b) => a.entrada.localeCompare(b.entrada));
  const encerradas = reservas.filter((r) => r.status !== 'solicitada' && !ocupa(r)).sort((a, b) => b.entrada.localeCompare(a.entrada));
  const mudar = async (r: Reserva, status: Reserva['status'], aviso: string) => {
    if (status === 'cancelada' && !confirm(`Cancelar a reserva de ${r.hospede}?`)) return;
    try { await atualizar('alojamento_reservas', r.id, { status }); flash(aviso); } catch (e) { flash(errMsg(e), true); }
  };
  const linha = (r: Reserva) => {
    const [nome, cor] = STATUS_RESERVA[r.status];
    const n = diarias(r.entrada, r.saida);
    return (
      <li key={r.id}>
        <span>
          <b>{r.hospede}</b>
          <small className="muted">{fmtDate(r.entrada)} a {fmtDate(r.saida)} · {n} diária{n > 1 ? 's' : ''} · {pessoasTxt(r.pessoas)}</small>
          <small className="muted">{r.quarto_nome} · {valorTxt(r.valor_total)}{r.associado_id ? '' : ' · não associado'}</small>
        </span>
        <span className="aa-lista-lado"><span className={'tag ' + cor}>{nome}</span></span>
        {r.acompanhantes && <p className="muted">Acompanhantes: {r.acompanhantes}</p>}
        {r.observacao && <p className="muted">{r.observacao}</p>}
        {r.resposta && <p className="muted">Resposta: {r.resposta}</p>}
        <span className="linha">
          {r.status === 'solicitada' && <button className="btn peq primario" onClick={() => setEdit(r)}>Responder pedido</button>}
          {r.status === 'confirmada' && r.entrada <= todayIso() && <button className="btn peq primario" onClick={() => mudar(r, 'hospedada', 'Entrada registrada.')}>Registrar entrada</button>}
          {r.status === 'hospedada' && <button className="btn peq primario" onClick={() => mudar(r, 'concluida', 'Saída registrada.')}>Registrar saída</button>}
          {ocupa(r) && <button className="btn peq" onClick={() => setEdit(r)}>Alterar</button>}
          {r.telefone && r.status !== 'cancelada' && <a className="btn peq" target="_blank" rel="noreferrer" href={waLink(r.telefone, `Olá! Aqui é da ASPRA-MS, sobre a sua reserva no alojamento de ${fmtDate(r.entrada)} a ${fmtDate(r.saida)}.`)}><MessageCircle size={14} /> WhatsApp</a>}
          {r.status === 'confirmada' && <button className="btn peq" onClick={() => mudar(r, 'cancelada', 'Reserva cancelada.')}>Cancelar</button>}
        </span>
      </li>
    );
  };
  if (!cuidaAlojamento(u)) return null;
  return (
    <>
      <Barra titulo="Alojamento" sub="Pedidos dos associados, ocupação, quartos e regras.">
        <button className="btn primario" disabled={!quartos.some((q) => q.ativo)} onClick={() => setEdit({ quarto_id: emUso.length === 1 ? emUso[0].id : undefined, entrada: todayIso(), saida: somaDias(todayIso(), 1), pessoas: 1 })}><Plus size={16} /> Registrar reserva</button>
      </Barra>
      {cfg && !cfg.aberto && <p className="aloj-aviso"><b>Pedidos fechados.</b> O associado ainda não vê o alojamento na Área do Associado. Cadastre os quartos e abra em Regras.</p>}
      <div className="seg desp-filtro">
        <button className={aba === 'reservas' ? 'ativo' : ''} onClick={() => setAba('reservas')}>Reservas{pedidos.length ? ` (${pedidos.length})` : ''}</button>
        <button className={aba === 'mapa' ? 'ativo' : ''} onClick={() => setAba('mapa')}>Ocupação</button>
        <button className={aba === 'quartos' ? 'ativo' : ''} onClick={() => setAba('quartos')}>Quartos</button>
        <button className={aba === 'regras' ? 'ativo' : ''} onClick={() => setAba('regras')}>Regras</button>
      </div>
      {error || erroQ ? <p className="erro">{error ?? erroQ}</p> : loading ? <Vazio>Carregando…</Vazio> : aba === 'reservas' ? (
        <>
          <div className="bloco"><h2>Pedidos para responder</h2>{pedidos.length ? <ul className="aa-lista">{pedidos.map(linha)}</ul> : <p className="muted peq-txt">Nenhum pedido aguardando.</p>}</div>
          <div className="bloco" style={{ marginTop: 16 }}><h2>Reservas marcadas</h2>{marcadas.length ? <ul className="aa-lista">{marcadas.map(linha)}</ul> : <p className="muted peq-txt">Nenhuma reserva marcada.</p>}
            {encerradas.length > 0 && <button className="btn link" onClick={() => setAntigas(!antigas)}>{antigas ? 'Esconder encerradas' : `Ver encerradas (${encerradas.length})`}</button>}
            {antigas && <ul className="aa-lista">{encerradas.slice(0, 100).map(linha)}</ul>}
          </div>
        </>
      ) : aba === 'mapa' ? <Mapa quartos={quartos} reservas={reservas} bloqueios={bloqueios} modo={cfg?.modo} /> : aba === 'quartos' ? (
        <>
          <div className="bloco">
            <div className="linha entre"><h2>Quartos</h2><button className="btn peq" onClick={() => setQuarto({ nome: '', descricao: '', ativo: true })}><Plus size={14} /> Cadastrar quarto</button></div>
            {!quartos.length ? <Vazio>Nenhum quarto cadastrado.</Vazio> : <ul className="aa-lista">{[...quartos].sort((a, b) => a.nome.localeCompare(b.nome)).map((q) => (
              <li key={q.id}><span><b>{q.nome}</b><small className="muted">{q.vagas} vaga{q.vagas > 1 ? 's' : ''} · diária: {valorTxt(q.valor_diaria)}{q.descricao ? ' · ' + q.descricao : ''}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + (q.ativo ? 'verde' : '')}>{q.ativo ? 'Em uso' : 'Fora de uso'}</span><button className="btn peq" onClick={() => setQuarto(q)}>Editar</button></span></li>
            ))}</ul>}
          </div>
          <div className="bloco" style={{ marginTop: 16 }}>
            <div className="linha entre"><h2>Períodos fechados</h2><button className="btn peq" disabled={!quartos.length} onClick={() => setFechar(true)}>Fechar período</button></div>
            {!bloqueios.some((b) => b.fim >= todayIso()) ? <p className="muted peq-txt">Nenhum período fechado. Use para reforma, limpeza ou evento.</p> : <ul className="aa-lista">{bloqueios.filter((b) => b.fim >= todayIso()).sort((a, b) => a.inicio.localeCompare(b.inicio)).map((b) => (
              <li key={b.id}><span><b>{b.quarto_id ? quartos.find((q) => q.id === b.quarto_id)?.nome ?? 'Quarto' : 'Todos os quartos'}</b><small className="muted">{fmtDate(b.inicio)} a {fmtDate(b.fim)}{b.motivo ? ' · ' + b.motivo : ''}</small></span>
                <button className="btn peq" onClick={() => remove('alojamento_bloqueios', b.id, u.nome).then(() => flash('Período liberado.')).catch((e) => flash(errMsg(e), true))}>Liberar</button></li>
            ))}</ul>}
          </div>
        </>
      ) : cfg ? <Regras cfg={cfg} temQuarto={quartos.some((q) => q.ativo)} /> : <Vazio>Não foi possível carregar as regras.</Vazio>}
      {edit && <ReservaForm u={u} inicial={edit} quartos={quartos} reservas={reservas} bloqueios={bloqueios} modo={cfg?.modo} onClose={() => setEdit(null)} />}
      {quarto && <QuartoForm u={u} q={quarto} modo={cfg?.modo} onClose={() => setQuarto(null)} />}
      {fechar && <FecharForm u={u} quartos={quartos} reservas={reservas} onClose={() => setFechar(false)} />}
    </>
  );
}

function Mapa({ quartos, reservas, bloqueios, modo }: { quartos: Quarto[]; reservas: Reserva[]; bloqueios: Bloqueio[]; modo: AlojConfig['modo'] }) {
  const [inicio, setInicio] = useState(todayIso());
  const dias = Array.from({ length: DIAS_MAPA }, (_, i) => somaDias(inicio, i));
  const ativos = quartos.filter((q) => q.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
  if (!ativos.length) return <div className="bloco"><Vazio>Cadastre os quartos para ver a ocupação.</Vazio></div>;
  return (
    <div className="bloco">
      <div className="linha entre">
        <h2>{fmtDate(dias[0])} a {fmtDate(dias[DIAS_MAPA - 1])}</h2>
        <span className="linha"><button className="btn peq" aria-label="Dias anteriores" onClick={() => setInicio(somaDias(inicio, -DIAS_MAPA))}><ChevronLeft size={16} /></button><button className="btn peq" onClick={() => setInicio(todayIso())}>Hoje</button><button className="btn peq" aria-label="Próximos dias" onClick={() => setInicio(somaDias(inicio, DIAS_MAPA))}><ChevronRight size={16} /></button></span>
      </div>
      <div className="aloj-rolagem" tabIndex={0} role="region" aria-label="Mapa de ocupação">
        <table className="aloj-mapa">
          <thead><tr><th scope="col">Quarto</th>{dias.map((d) => <th scope="col" key={d}>{new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}<br />{d.slice(8)}</th>)}</tr></thead>
          <tbody>{ativos.map((q) => (
            <tr key={q.id}><th scope="row">{q.nome}</th>{dias.map((d) => {
              const fechado = fechadoEm(q.id, d, bloqueios);
              const hosp = hospedesEm(q.id, d, reservas);
              const livres = vagasLivres(q, d, somaDias(d, 1), reservas, bloqueios, modo);
              const quem = hosp.map((r) => r.hospede).join(', ');
              return <td key={d} className={fechado ? 'fechado' : livres === 0 ? 'cheio' : hosp.length ? 'parcial' : 'livre'} title={fechado ? 'Fechado' + (fechado.motivo ? ': ' + fechado.motivo : '') : quem || 'Livre'}>{fechado ? 'Fech.' : livres === 0 ? 'Cheio' : livres}</td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
      <p className="muted peq-txt">O número mostra as vagas livres na noite. Pedido sem resposta não ocupa vaga.</p>
    </div>
  );
}

function ReservaForm({ u, inicial, quartos, reservas, bloqueios, modo, onClose }: { u: UsuarioEquipe; inicial: Partial<Reserva>; quartos: Quarto[]; reservas: Reserva[]; bloqueios: Bloqueio[]; modo: AlojConfig['modo']; onClose: () => void }) {
  const novo = !inicial.id;
  const pedido = inicial.status === 'solicitada';
  const { rows: associados } = useTable<Associado>('associados', novo);
  const [f, setF] = useState<Partial<Reserva>>(inicial);
  const [valor, setValor] = useState(inicial.valor_total === null || inicial.valor_total === undefined ? '' : String(inicial.valor_total));
  const [termo, setTermo] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const n = diarias(f.entrada ?? '', f.saida ?? '');
  /** Muda quarto, datas ou pessoas e refaz o valor pela diária cadastrada. */
  const up = (v: Partial<Reserva>) => {
    const x = { ...f, ...v };
    setF(x);
    const total = valorReserva(quartos.find((q) => q.id === x.quarto_id)?.valor_diaria, Math.max(0, diarias(x.entrada ?? '', x.saida ?? '')), x.pessoas ?? 1, modo);
    setValor(total === null ? '' : String(total));
  };
  const livres = (q: Quarto) => (n > 0 && n <= 60 ? vagasLivres(q, f.entrada!, f.saida!, reservas, bloqueios, modo, f.id) : 0);
  const achados = novo && !f.associado_id && termo.trim().length >= 3 ? associados.filter((a) => !['desligado', 'falecido'].includes(a.situacao) && (a.nome.toLowerCase().includes(termo.trim().toLowerCase()) || a.matricula === termo.trim())).slice(0, 6) : [];
  const gravar = async (status: Reserva['status']) => {
    if (busy) return;
    const recusa = status === 'recusada';
    const q = quartos.find((x) => x.id === f.quarto_id);
    if (recusa && !f.resposta?.trim()) return setErro('Escreva o motivo para o associado.');
    if (!recusa) {
      if (novo && !f.associado_id && termo.trim().length < 3) return setErro('Informe o hóspede.');
      if (n < 1 || n > 60) return setErro('Confira as datas: a saída deve ser depois da entrada.');
      if (!q) return setErro('Escolha o quarto.');
      if (!Number.isInteger(f.pessoas) || f.pessoas! < 1) return setErro('Informe quantas pessoas.');
      if (f.pessoas! > livres(q)) return setErro('Não há vaga neste quarto para essas datas.');
      if (valor !== '' && !(Number(valor) >= 0)) return setErro('Confira o valor.');
    }
    setBusy(true); setErro('');
    const dados = { quarto_id: f.quarto_id, entrada: f.entrada, saida: f.saida, pessoas: f.pessoas, valor_total: valor === '' ? null : Number(valor), telefone: onlyDigits(f.telefone ?? ''), acompanhantes: (f.acompanhantes ?? '').trim() };
    try {
      if (novo) await inserirVarios('alojamento_reservas', [{ ...dados, quarto_nome: q!.nome, associado_id: f.associado_id ?? null, hospede: f.hospede ?? termo.trim(), observacao: (f.observacao ?? '').trim(), status: 'confirmada' }], u.nome);
      else await atualizar('alojamento_reservas', f.id!, recusa ? { status, resposta: f.resposta!.trim() } : { ...dados, quarto_nome: q!.nome, status, resposta: f.resposta?.trim() || null });
      flash(recusa ? 'Pedido recusado. O associado vê o motivo.' : novo || pedido ? 'Reserva confirmada.' : 'Reserva alterada.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={novo ? 'Registrar reserva' : pedido ? 'Responder pedido' : 'Alterar reserva'} onClose={() => !busy && onClose()} base={<>
      <button className="btn" disabled={busy} onClick={onClose}>Voltar</button>
      {pedido && <button className="btn perigo" disabled={busy} onClick={() => gravar('recusada')}>Recusar</button>}
      <button className="btn primario" disabled={busy} onClick={() => gravar(novo || pedido ? 'confirmada' : inicial.status!)}>{busy ? 'Salvando…' : novo || pedido ? 'Confirmar reserva' : 'Salvar'}</button></>}>
      <div className="grade g2">
        {novo && !f.associado_id ? (
          <div className="col2">
            <Campo label="Hóspede *" dica="Digite o nome ou a matrícula e escolha o associado. Se não for associado, deixe só o nome escrito."><input maxLength={160} value={termo} onChange={(e) => setTermo(e.target.value)} /></Campo>
            {achados.length > 0 && <div className="fass-achados">{achados.map((a) => <button type="button" key={a.id} onClick={() => setF({ ...f, associado_id: a.id, hospede: a.nome, telefone: a.telefone ?? '' })}><b>{a.nome}</b><small className="muted">{[a.graduacao, a.unidade].filter(Boolean).join(' · ')}</small></button>)}</div>}
          </div>
        ) : <div className="col2 linha entre"><b>{f.hospede}</b>{novo && <button type="button" className="btn peq" onClick={() => setF({ ...f, associado_id: null, hospede: undefined })}>Trocar</button>}</div>}
        {pedido && f.observacao && <p className="col2" style={{ margin: 0 }}>{f.observacao}</p>}
        <Campo label="Entrada *"><input type="date" value={f.entrada ?? ''} onChange={(e) => up({ entrada: e.target.value })} /></Campo>
        <Campo label="Saída *"><input type="date" min={f.entrada} value={f.saida ?? ''} onChange={(e) => up({ saida: e.target.value })} /></Campo>
        <Campo label="Quarto *"><select value={f.quarto_id ?? ''} onChange={(e) => up({ quarto_id: e.target.value })}><option value="">Escolher…</option>{quartos.filter((q) => q.ativo || q.id === inicial.quarto_id).sort((a, b) => a.nome.localeCompare(b.nome)).map((q) => <option key={q.id} value={q.id}>{q.nome} · {livres(q)} vaga(s) livre(s)</option>)}</select></Campo>
        <Campo label="Pessoas *"><input type="number" min={1} max={50} value={f.pessoas ?? ''} onChange={(e) => up({ pessoas: Number(e.target.value) })} /></Campo>
        <Campo label="Valor total (R$)" dica={valor === '' ? 'Vazio aparece como "valor a definir".' : 'Calculado pela diária. Pode ser alterado.'}><input type="number" inputMode="decimal" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        <Campo label="Celular"><input inputMode="tel" value={maskPhone(f.telefone ?? '')} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Campo>
        <Campo label="Acompanhantes" className="col2"><input maxLength={500} value={f.acompanhantes ?? ''} onChange={(e) => setF({ ...f, acompanhantes: e.target.value })} /></Campo>
        {novo ? <Campo label="Observação" className="col2"><input maxLength={500} value={f.observacao ?? ''} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></Campo>
          : <Campo label="Resposta ao associado" className="col2" dica={pedido ? 'Obrigatória se for recusar.' : undefined}><textarea rows={2} maxLength={500} value={f.resposta ?? ''} onChange={(e) => setF({ ...f, resposta: e.target.value })} /></Campo>}
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function QuartoForm({ u, q, modo, onClose }: { u: UsuarioEquipe; q: Partial<Quarto>; modo: AlojConfig['modo']; onClose: () => void }) {
  const [f, setF] = useState(q);
  const [valor, setValor] = useState(q.valor_diaria === null || q.valor_diaria === undefined ? '' : String(q.valor_diaria));
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if (!f.nome?.trim()) return setErro('Informe o nome do quarto.');
    if (!Number.isInteger(f.vagas) || f.vagas! < 1 || f.vagas! > 50) return setErro('Informe quantas vagas o quarto tem.');
    if (valor !== '' && !(Number(valor) >= 0)) return setErro('Confira o valor da diária.');
    setBusy(true); setErro('');
    try { await save('alojamento_quartos', { ...f, nome: f.nome.trim(), descricao: (f.descricao ?? '').trim(), valor_diaria: valor === '' ? null : Number(valor) }, u.nome); flash('Quarto salvo.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo={q.id ? 'Editar quarto' : 'Cadastrar quarto'} onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <div className="grade g2">
        <Campo label="Nome do quarto *" className="col2"><input maxLength={80} value={f.nome ?? ''} onChange={(e) => setF({ ...f, nome: e.target.value })} /></Campo>
        <Campo label="Vagas (pessoas) *"><input type="number" min={1} max={50} value={f.vagas ?? ''} onChange={(e) => setF({ ...f, vagas: e.target.value === '' ? undefined : Number(e.target.value) })} /></Campo>
        <Campo label={`Diária (R$)${modo ? (modo === 'vaga' ? ' por pessoa' : ' do quarto') : ''}`} dica="Vazio: a definir. Zero: sem custo."><input type="number" inputMode="decimal" min={0} step="0.01" value={valor} onChange={(e) => setValor(e.target.value)} /></Campo>
        <Campo label="Descrição" className="col2" dica="O associado lê este texto."><input maxLength={300} value={f.descricao ?? ''} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Campo>
        <Campo label="Situação"><select value={f.ativo ? '1' : '0'} onChange={(e) => setF({ ...f, ativo: e.target.value === '1' })}><option value="1">Em uso</option><option value="0">Fora de uso</option></select></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function FecharForm({ u, quartos, reservas, onClose }: { u: UsuarioEquipe; quartos: Quarto[]; reservas: Reserva[]; onClose: () => void }) {
  const [f, setF] = useState({ quarto_id: '', inicio: todayIso(), fim: todayIso(), motivo: '' });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if (!f.inicio || !f.fim || f.fim < f.inicio) return setErro('Confira as datas.');
    if (reservas.some((r) => ocupa(r) && (!f.quarto_id || r.quarto_id === f.quarto_id) && r.entrada <= f.fim && r.saida > f.inicio)) return setErro('Há reserva confirmada nesse período. Resolva a reserva antes de fechar.');
    setBusy(true); setErro('');
    try { await inserirVarios('alojamento_bloqueios', [{ ...f, quarto_id: f.quarto_id || null, motivo: f.motivo.trim() }], u.nome); flash('Período fechado.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo="Fechar período" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Fechar período'}</button></>}>
      <div className="grade g2">
        <Campo label="Quarto" className="col2"><select value={f.quarto_id} onChange={(e) => setF({ ...f, quarto_id: e.target.value })}><option value="">Todos os quartos</option>{quartos.map((q) => <option key={q.id} value={q.id}>{q.nome}</option>)}</select></Campo>
        <Campo label="Primeira noite"><input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></Campo>
        <Campo label="Última noite"><input type="date" min={f.inicio} value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></Campo>
        <Campo label="Motivo" className="col2" dica="Só a equipe vê."><input maxLength={200} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function Regras({ cfg, temQuarto }: { cfg: AlojConfig; temQuarto: boolean }) {
  const [f, setF] = useState(cfg);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const num = (v: string) => (v === '' ? null : Number(v));
  const inteiro = (v: number | null | undefined, max: number) => v === null || v === undefined || (Number.isInteger(v) && v >= 1 && v <= max);
  const salvar = async () => {
    if (busy) return;
    if (f.aberto && !f.modo) return setErro('Antes de abrir, escolha se a reserva é do quarto inteiro ou por vaga.');
    if (f.aberto && !temQuarto) return setErro('Antes de abrir, cadastre pelo menos um quarto.');
    if (!inteiro(f.max_diarias, 60)) return setErro('O limite de diárias vai de 1 a 60.');
    if (!inteiro(f.antecedencia_dias, 365)) return setErro('A antecedência vai de 1 a 365 dias.');
    setBusy(true); setErro('');
    try {
      await atualizar('alojamento_config', cfg.id, { aberto: f.aberto, modo: f.modo || null, aceita_acompanhante: f.aceita_acompanhante, max_diarias: f.max_diarias ?? null, antecedencia_dias: f.antecedencia_dias ?? null, hora_entrada: f.hora_entrada || null, hora_saida: f.hora_saida || null, regras: f.regras.trim() });
      flash('Regras salvas.');
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="bloco">
      <div className="grade g2">
        <Campo label="Pedidos pela Área do Associado" className="col2"><select value={f.aberto ? '1' : '0'} onChange={(e) => setF({ ...f, aberto: e.target.value === '1' })}><option value="0">Fechados: o associado não consegue pedir</option><option value="1">Abertos: o associado pede e a equipe confirma</option></select></Campo>
        <Campo label="Como a reserva funciona"><select value={f.modo ?? ''} onChange={(e) => setF({ ...f, modo: (e.target.value || null) as AlojConfig['modo'] })}><option value="">Ainda não definido</option><option value="quarto">Quarto inteiro, diária do quarto</option><option value="vaga">Por vaga, dividindo o quarto, diária por pessoa</option></select></Campo>
        <Campo label="Acompanhantes"><select value={f.aceita_acompanhante ? '1' : '0'} onChange={(e) => setF({ ...f, aceita_acompanhante: e.target.value === '1' })}><option value="0">Só o associado</option><option value="1">Associado e acompanhantes</option></select></Campo>
        <Campo label="Máximo de diárias por reserva" dica="Vazio: sem limite definido."><input type="number" min={1} max={60} value={f.max_diarias ?? ''} onChange={(e) => setF({ ...f, max_diarias: num(e.target.value) })} /></Campo>
        <Campo label="Pedir com até quantos dias de antecedência" dica="Vazio: sem limite definido."><input type="number" min={1} max={365} value={f.antecedencia_dias ?? ''} onChange={(e) => setF({ ...f, antecedencia_dias: num(e.target.value) })} /></Campo>
        <Campo label="Entrada a partir de"><input type="time" value={(f.hora_entrada ?? '').slice(0, 5)} onChange={(e) => setF({ ...f, hora_entrada: e.target.value })} /></Campo>
        <Campo label="Saída até"><input type="time" value={(f.hora_saida ?? '').slice(0, 5)} onChange={(e) => setF({ ...f, hora_saida: e.target.value })} /></Campo>
        <Campo label="Regras do alojamento" className="col2" dica="O associado lê antes de pedir."><textarea rows={5} maxLength={3000} value={f.regras} onChange={(e) => setF({ ...f, regras: e.target.value })} /></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn primario" style={{ marginTop: 12 }} disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar regras'}</button>
    </div>
  );
}
