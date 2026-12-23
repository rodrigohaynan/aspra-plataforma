import { useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';
import { Campo, flash, Modal } from '../components/ui';
import {
  cancelarReserva, diarias, opcoesAlojamento, pedirReserva, podeCancelar, somaDias, STATUS_RESERVA, valorReserva,
  type AlojConfig, type OpcaoQuarto, type Reserva,
} from '../lib/alojamento';
import { errMsg, fmtDate, fmtMoney, maskPhone, onlyDigits, todayIso } from '../lib/format';
import { useFiltrado, useTable } from '../lib/store';
import type { Associado } from '../lib/types';

const valorTxt = (v: number | null | undefined) => (v === null || v === undefined ? 'Valor a confirmar com a Secretaria' : Number(v) === 0 ? 'Sem custo' : fmtMoney(Number(v)));

/** Reserva do alojamento. Só aparece quando a diretoria abre os pedidos (ou se o associado já tem reserva). */
export function MeuAlojamento({ a }: { a: Associado }) {
  const { rows: cfgs } = useTable<AlojConfig>('alojamento_config');
  const { rows } = useFiltrado<Reserva>('alojamento_reservas', 'associado_id', a.id);
  const [novo, setNovo] = useState(false);
  const cfg = cfgs[0];
  const lista = [...rows].sort((x, y) => y.entrada.localeCompare(x.entrada)).slice(0, 6);
  if (!cfg || (!cfg.aberto && !lista.length)) return null;
  const cancelar = async (r: Reserva) => {
    if (!confirm('Cancelar esta reserva?')) return;
    try { await cancelarReserva(r.id); flash('Reserva cancelada.'); } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <section className="bloco aa-servico" id="aa-alojamento" aria-labelledby="aa-aloj-t">
      <h2 id="aa-aloj-t"><BedDouble size={18} aria-hidden="true" /> Alojamento</h2>
      {!cfg.aberto ? <p className="muted peq-txt">Os pedidos de reserva estão fechados no momento.</p> : a.situacao !== 'ativo' ? <p className="muted peq-txt">A reserva é para associado com a situação ativa. Fale com a Secretaria.</p> : <button type="button" className="btn primario" onClick={() => setNovo(true)}>Pedir reserva</button>}
      {!lista.length ? <p className="muted peq-txt">Suas reservas e as respostas aparecem aqui.</p> : (
        <ul className="aa-lista">
          {lista.map((r) => {
            const [nome, cor] = STATUS_RESERVA[r.status];
            return (
              <li key={r.id}>
                <span><b>{fmtDate(r.entrada)} a {fmtDate(r.saida)}</b><small className="muted">{r.quarto_nome} · {valorTxt(r.valor_total)}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + cor}>{nome}</span></span>
                {r.resposta && <p className="aa-resposta">{r.resposta}</p>}
                {podeCancelar(r) && <button type="button" className="btn link" onClick={() => cancelar(r)}>Cancelar reserva</button>}
              </li>
            );
          })}
        </ul>
      )}
      {novo && <Pedido a={a} cfg={cfg} onClose={() => setNovo(false)} />}
    </section>
  );
}

function Pedido({ a, cfg, onClose }: { a: Associado; cfg: AlojConfig; onClose: () => void }) {
  const hoje = todayIso();
  const [f, setF] = useState({ entrada: '', saida: '', pessoas: 1, quarto_id: '', acompanhantes: '', observacao: '', telefone: a.telefone ?? '' });
  const [opcoes, setOpcoes] = useState<OpcaoQuarto[] | null>(null);
  const [aceito, setAceito] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const n = diarias(f.entrada, f.saida);
  const limite = cfg.max_diarias ?? 60;
  const datasOk = f.entrada >= hoje && n >= 1 && n <= limite;
  useEffect(() => {
    setOpcoes(null);
    if (!datasOk) return;
    let vale = true;
    setErro('');
    opcoesAlojamento(f.entrada, f.saida).then((r) => vale && setOpcoes(r)).catch((e) => vale && setErro(errMsg(e)));
    return () => { vale = false; };
  }, [f.entrada, f.saida, datasOk]);
  // com um quarto só não há o que escolher: ele já vem marcado
  const unico = opcoes?.length === 1;
  const q = unico ? opcoes[0] : opcoes?.find((x) => x.id === f.quarto_id);
  const cabe = (x: OpcaoQuarto) => x.livres >= f.pessoas;
  const enviar = async () => {
    if (busy) return;
    if (!datasOk) return setErro(n > limite ? `O limite é de ${limite} diária(s) por reserva.` : 'Escolha a entrada e a saída.');
    if (!q || !cabe(q)) return setErro(unico ? 'Não há vaga para essas datas. Tente outras.' : 'Escolha um quarto com vaga.');
    if (f.pessoas > 1 && !f.acompanhantes.trim()) return setErro('Informe o nome dos acompanhantes.');
    if (cfg.regras && !aceito) return setErro('Leia e aceite as regras do alojamento.');
    setBusy(true); setErro('');
    try {
      await pedirReserva(a, { quarto_id: q.id, entrada: f.entrada, saida: f.saida, pessoas: f.pessoas, acompanhantes: f.pessoas > 1 ? f.acompanhantes.trim() : '', observacao: f.observacao.trim(), telefone: onlyDigits(f.telefone) }, q, cfg.modo);
      flash('Pedido enviado. A vaga fica garantida depois da confirmação.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  const horarios = [cfg.hora_entrada && `entrada a partir de ${cfg.hora_entrada.slice(0, 5)}`, cfg.hora_saida && `saída até ${cfg.hora_saida.slice(0, 5)}`].filter(Boolean).join(' e ');
  return (
    <Modal titulo="Pedir reserva no alojamento" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={enviar}>{busy ? 'Enviando…' : 'Enviar pedido'}</button></>}>
      <div className="grade g2">
        <Campo label="Entrada"><input type="date" min={hoje} max={cfg.antecedencia_dias ? somaDias(hoje, cfg.antecedencia_dias) : undefined} value={f.entrada} onChange={(e) => setF({ ...f, entrada: e.target.value, saida: e.target.value && f.saida <= e.target.value ? somaDias(e.target.value, 1) : f.saida })} /></Campo>
        <Campo label="Saída"><input type="date" min={f.entrada ? somaDias(f.entrada, 1) : hoje} value={f.saida} onChange={(e) => setF({ ...f, saida: e.target.value })} /></Campo>
        {cfg.aceita_acompanhante && <Campo label="Pessoas, contando você"><input type="number" min={1} max={20} value={f.pessoas} onChange={(e) => setF({ ...f, pessoas: Math.max(1, Math.trunc(Number(e.target.value)) || 1) })} /></Campo>}
        <Campo label="Celular"><input inputMode="tel" value={maskPhone(f.telefone)} onChange={(e) => setF({ ...f, telefone: e.target.value })} /></Campo>
        {f.pessoas > 1 && <Campo label="Nome dos acompanhantes" className="col2"><input maxLength={500} value={f.acompanhantes} onChange={(e) => setF({ ...f, acompanhantes: e.target.value })} /></Campo>}
        <fieldset className="col2 aloj-opcoes">
          <legend>{unico ? 'Disponibilidade' : 'Quarto'}</legend>
          {!datasOk ? <p className="muted peq-txt">{n > limite ? `O limite é de ${limite} diária(s) por reserva.` : 'Escolha as datas para ver as vagas.'}</p> : !opcoes ? <p className="muted peq-txt">{erro ? 'Não foi possível ver as vagas.' : 'Procurando vagas…'}</p> : !opcoes.length ? <p className="muted peq-txt">Nenhum quarto disponível.</p> : opcoes.map((x) => (
            <label key={x.id} className={(cabe(x) ? '' : 'sem-vaga') + (unico ? ' unico' : '')}>
              {!unico && <input type="radio" name="quarto" disabled={!cabe(x)} checked={f.quarto_id === x.id && cabe(x)} onChange={() => setF({ ...f, quarto_id: x.id })} />}
              <span><b>{x.nome}</b>{x.descricao && <small className="muted">{x.descricao}</small>}<small className="muted">{x.livres === 0 ? 'Sem vaga nessas datas' : cfg.modo === 'vaga' ? `${x.livres} vaga(s) livre(s)` : `Quarto inteiro, até ${x.vagas} pessoa(s)`}</small></span>
              <b className="aloj-valor">{x.valor_diaria === null || x.valor_diaria === undefined ? 'A confirmar' : valorTxt(valorReserva(x.valor_diaria, n, f.pessoas, cfg.modo))}</b>
            </label>
          ))}
        </fieldset>
        <Campo label="Observação (opcional)" className="col2"><input maxLength={500} placeholder="Ex.: chego à noite" value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></Campo>
        {horarios && <p className="col2 muted peq-txt" style={{ margin: 0 }}>Horários: {horarios}.</p>}
        {cfg.regras && <div className="col2 aloj-regras"><b>Regras do alojamento</b><p>{cfg.regras}</p><label className="linha"><input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} /> Li e aceito as regras</label></div>}
      </div>
      <p className="muted peq-txt">O pedido vai para a equipe da ASPRA-MS. A vaga só fica garantida depois da confirmação.</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
