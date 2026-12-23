import { useEffect, useState } from 'react';
import { Copy, Download, Gavel, MessageSquareHeart, Wallet } from 'lucide-react';
import { Campo, flash, Modal } from '../components/ui';
import {
  cancelarPedido, enviarDoAssociado, FORMA_MENSALIDADE, nomeMes, situacaoMensalidade, STATUS_JURIDICO,
  type Mensalidade, type PagamentoConfig, type PedidoJuridico, type Sugestao,
} from '../lib/atendimento';
import { errMsg, fmtDate, fmtMoney, fmtTime } from '../lib/format';
import { useRoute } from '../lib/router';
import { linkBoleto, useFiltrado, useTable } from '../lib/store';
import type { Associado } from '../lib/types';
import { MeuAlojamento } from './MeuAlojamento';

/** Mensalidades, pedidos ao Jurídico e sugestões: cada associado vê só o que é dele (regra no servidor). */
export function ServicosAssociado({ a }: { a: Associado }) {
  const ir = useRoute().query.get('ir');
  useEffect(() => {
    if (!ir) return;
    const t = setTimeout(() => document.getElementById('aa-' + ir)?.scrollIntoView({ block: 'start' }), 250);
    return () => clearTimeout(t);
  }, [ir]);
  return (
    <div className="cont aa-servicos">
      <MinhasMensalidades a={a} />
      <MeuJuridico a={a} abrirNovo={ir === 'juridico'} />
      <MeuAlojamento a={a} />
      <MinhasSugestoes a={a} />
    </div>
  );
}

async function copiar(texto: string, aviso: string) {
  try { await navigator.clipboard.writeText(texto); flash(aviso); }
  catch { flash('Não foi possível copiar. Selecione e copie o texto.', true); }
}

function MinhasMensalidades({ a }: { a: Associado }) {
  const { rows, loading, error } = useFiltrado<Mensalidade>('mensalidades', 'associado_id', a.id);
  const { rows: cfgs } = useTable<PagamentoConfig>('pagamento_config');
  const cfg = cfgs[0];
  const [todas, setTodas] = useState(false);
  const lista = [...rows].sort((x, y) => y.competencia.localeCompare(x.competencia));
  const aPagar = lista.filter((m) => m.situacao === 'em_aberto' && m.forma !== 'econsig');
  const baixar = async (m: Mensalidade) => {
    try {
      const link = document.createElement('a');
      link.href = await linkBoleto(m.boleto!);
      link.download = `boleto-aspra-${m.competencia.slice(0, 7)}.pdf`;
      link.click();
    } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <section className="bloco aa-servico" id="aa-mensalidades" aria-labelledby="aa-mens-t">
      <h2 id="aa-mens-t"><Wallet size={18} aria-hidden="true" /> Minhas mensalidades</h2>
      {loading ? <p className="muted peq-txt">Carregando…</p> : error ? <p className="erro">Não foi possível carregar as mensalidades.</p> : !lista.length ? (
        <p className="muted peq-txt">Nenhuma mensalidade lançada ainda. Os lançamentos do Financeiro aparecem aqui.</p>
      ) : (
        <ul className="aa-lista">
          {(todas ? lista : lista.slice(0, 4)).map((m) => {
            const [nome, cor] = situacaoMensalidade(m);
            return (
              <li key={m.id}>
                <span><b>{nomeMes(m.competencia)}</b><small className="muted">{FORMA_MENSALIDADE[m.forma]}{m.pago_em ? ' · paga em ' + fmtDate(m.pago_em) : m.vencimento && m.situacao === 'em_aberto' ? ' · vence em ' + fmtDate(m.vencimento) : ''}</small></span>
                <span className="aa-lista-lado"><b>{fmtMoney(Number(m.valor))}</b><span className={'tag ' + cor}>{nome}</span></span>
                {m.boleto && m.situacao === 'em_aberto' && <button type="button" className="btn peq" onClick={() => baixar(m)}><Download size={14} /> Baixar boleto</button>}
              </li>
            );
          })}
        </ul>
      )}
      {lista.length > 4 && <button type="button" className="btn link" onClick={() => setTodas(!todas)}>{todas ? 'Mostrar menos' : `Ver todas (${lista.length})`}</button>}
      {(aPagar.length > 0 || a.forma_pagamento === 'pix') && (
        <div className="aa-pix">
          <b>Pagar por Pix</b>
          {cfg?.pix_chave ? (
            <>
              <div className="aa-pix-chave"><code>{cfg.pix_chave}</code><button type="button" className="btn peq primario" onClick={() => copiar(cfg.pix_chave, 'Chave Pix copiada.')}><Copy size={14} /> Copiar</button></div>
              {cfg.pix_titular && <small>Em nome de {cfg.pix_titular}. Confira o nome antes de confirmar.</small>}
              {cfg.instrucao && <small>{cfg.instrucao}</small>}
            </>
          ) : <small>A chave Pix ainda não foi cadastrada. Fale com a secretaria.</small>}
        </div>
      )}
    </section>
  );
}

function MeuJuridico({ a, abrirNovo }: { a: Associado; abrirNovo: boolean }) {
  const { rows, loading, error } = useFiltrado<PedidoJuridico>('juridico_pedidos', 'associado_id', a.id);
  const [novo, setNovo] = useState(abrirNovo);
  const [f, setF] = useState({ assunto: '', descricao: '', preferencia: '' });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const lista = [...rows].sort((x, y) => y.criado_em.localeCompare(x.criado_em));
  const enviar = async () => {
    if (busy) return;
    if (f.assunto.trim().length < 3) return setErro('Escreva o assunto.');
    setBusy(true); setErro('');
    try {
      await enviarDoAssociado('juridico_pedidos', a, { assunto: f.assunto.trim(), descricao: f.descricao.trim(), preferencia: f.preferencia.trim() });
      flash('Pedido enviado ao Jurídico.');
      setNovo(false); setF({ assunto: '', descricao: '', preferencia: '' });
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  const cancelar = async (p: PedidoJuridico) => {
    if (!confirm('Cancelar este pedido?')) return;
    try { await cancelarPedido(p.id); flash('Pedido cancelado.'); } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <section className="bloco aa-servico" id="aa-juridico" aria-labelledby="aa-jur-t">
      <h2 id="aa-jur-t"><Gavel size={18} aria-hidden="true" /> Jurídico</h2>
      <button type="button" className="btn primario" onClick={() => setNovo(true)}>Pedir atendimento com advogado</button>
      {loading ? <p className="muted peq-txt">Carregando…</p> : error ? <p className="erro">Não foi possível carregar os pedidos.</p> : !lista.length ? (
        <p className="muted peq-txt">Seus pedidos e as respostas do Jurídico aparecem aqui.</p>
      ) : (
        <ul className="aa-lista">
          {lista.map((p) => {
            const [nome, cor] = STATUS_JURIDICO[p.status];
            return (
              <li key={p.id}>
                <span><b>{p.assunto}</b><small className="muted">Pedido em {fmtDate(p.criado_em)}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + cor}>{nome}</span></span>
                {p.agendado_para && p.status === 'agendado' && <p><b>{fmtDate(p.agendado_para)} às {fmtTime(p.agendado_para)}</b>{p.atendente ? ' com ' + p.atendente : ''}</p>}
                {p.resposta && <p>{p.resposta}</p>}
                {(p.status === 'solicitado' || p.status === 'agendado') && <button type="button" className="btn link" onClick={() => cancelar(p)}>Cancelar pedido</button>}
              </li>
            );
          })}
        </ul>
      )}
      {novo && (
        <Modal titulo="Pedir atendimento jurídico" onClose={() => !busy && setNovo(false)} base={<><button className="btn" disabled={busy} onClick={() => setNovo(false)}>Voltar</button><button className="btn primario" disabled={busy} onClick={enviar}>{busy ? 'Enviando…' : 'Enviar pedido'}</button></>}>
          <div className="grade">
            <Campo label="Assunto"><input maxLength={120} value={f.assunto} onChange={(e) => setF({ ...f, assunto: e.target.value })} placeholder="Ex.: sindicância, recurso, orientação" /></Campo>
            <Campo label="Conte o que aconteceu (opcional)" dica="Só o setor Jurídico da associação lê este texto."><textarea rows={5} maxLength={2000} value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></Campo>
            <Campo label="Melhor dia e horário (opcional)"><input maxLength={200} value={f.preferencia} onChange={(e) => setF({ ...f, preferencia: e.target.value })} placeholder="Ex.: terça ou quinta, à tarde" /></Campo>
          </div>
          {erro && <p className="erro" role="alert">{erro}</p>}
        </Modal>
      )}
    </section>
  );
}

function MinhasSugestoes({ a }: { a: Associado }) {
  const { rows } = useFiltrado<Sugestao>('sugestoes', 'associado_id', a.id);
  const [tipo, setTipo] = useState<Sugestao['tipo']>('sugestao');
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const lista = [...rows].sort((x, y) => y.criado_em.localeCompare(x.criado_em)).slice(0, 5);
  const enviar = async () => {
    if (busy) return;
    if (texto.trim().length < 5) return flash('Escreva sua mensagem.', true);
    setBusy(true);
    try { await enviarDoAssociado('sugestoes', a, { tipo, texto: texto.trim() }); setTexto(''); flash('Mensagem enviada à diretoria. Obrigado!'); }
    catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return (
    <section className="bloco aa-servico" id="aa-sugestoes" aria-labelledby="aa-sug-t">
      <h2 id="aa-sug-t"><MessageSquareHeart size={18} aria-hidden="true" /> Sugestões e elogios</h2>
      <div className="seg" style={{ justifySelf: 'start' }}>
        <button type="button" className={tipo === 'sugestao' ? 'ativo' : ''} onClick={() => setTipo('sugestao')}>Sugestão</button>
        <button type="button" className={tipo === 'elogio' ? 'ativo' : ''} onClick={() => setTipo('elogio')}>Elogio</button>
      </div>
      <Campo label="Mensagem para a diretoria"><textarea rows={3} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
      <button type="button" className="btn primario" disabled={busy} onClick={enviar}>{busy ? 'Enviando…' : 'Enviar'}</button>
      {lista.length > 0 && (
        <ul className="aa-lista">
          {lista.map((s) => (
            <li key={s.id}>
              <span><b>{s.tipo === 'elogio' ? 'Elogio' : 'Sugestão'}</b><small className="muted">{fmtDate(s.criado_em)}</small></span>
              <span className="aa-lista-lado"><span className={'tag ' + (s.resposta ? 'verde' : '')}>{s.resposta ? 'Respondida' : s.lida ? 'Lida' : 'Enviada'}</span></span>
              <p>{s.texto}</p>
              {s.resposta && <p className="aa-resposta"><b>Diretoria:</b> {s.resposta}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
