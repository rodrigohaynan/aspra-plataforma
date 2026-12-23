import { useState } from 'react';
import { CheckCircle2, Forward, History, Mail, MessageCircle } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { moverContato, situacaoContato } from '../lib/atendimento';
import { podeEditar, podeVer } from '../lib/auth';
import { errMsg, fmtDate, fmtTime, maskPhone, waLink } from '../lib/format';
import { useDiretores, useFiltrado, useTable } from '../lib/store';
import type { ContatoHistorico, ContatoSite, Modelo, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const SITUACAO = { nova: ['Nova', 'ouro'], encaminhada: ['Encaminhada', 'azul'], respondida: ['Respondida', 'verde'] } as const;
const ACAO: Record<ContatoHistorico['acao'], string> = { encaminhou: 'Encaminhou', respondeu: 'Respondeu', reabriu: 'Reabriu', anotou: 'Anotou' };
/** Respostas prontas de fábrica; os modelos do painel (Mensagens prontas) também entram na lista. */
const PRONTAS = [
  { nome: 'Recebemos sua mensagem', texto: 'Olá, {nome}! Aqui é a ASPRA-MS. Recebemos a sua mensagem sobre "{assunto}" e vamos responder em breve.' },
  { nome: 'Encaminhada ao setor', texto: 'Olá, {nome}! Aqui é a ASPRA-MS. A sua mensagem sobre "{assunto}" foi encaminhada ao setor responsável, que vai falar com você.' },
  { nome: 'Pedir mais informações', texto: 'Olá, {nome}! Aqui é a ASPRA-MS, sobre a sua mensagem pelo site ("{assunto}"). Pode nos passar mais detalhes, por favor?' },
];

/** A Secretaria vê todas e encaminha; o diretor vê só o que foi encaminhado a ele. */
export function Contatos({ u }: { u: UsuarioEquipe }) {
  const { rows, loading, error } = useTable<ContatoSite>('contatos_site');
  const [filtro, setFiltro] = useState<'' | keyof typeof SITUACAO>('');
  const [aberta, setAberta] = useState<string | null>(null);
  const todas = podeVer(u, 'contatos');
  const minhas = rows.filter((c) => todas || c.encaminhada_para === u.id);
  const lista = minhas.filter((c) => !filtro || situacaoContato(c) === filtro).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  const c = minhas.find((x) => x.id === aberta);
  return (
    <>
      <Barra titulo="Fale conosco" sub={todas ? 'Mensagens do site. Responda ou encaminhe ao diretor responsável.' : 'Mensagens do site encaminhadas a você.'} />
      <div className="seg desp-filtro">
        <button className={!filtro ? 'ativo' : ''} onClick={() => setFiltro('')}>Todas ({minhas.length})</button>
        {(Object.keys(SITUACAO) as (keyof typeof SITUACAO)[]).map((s) => <button key={s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>{SITUACAO[s][0]} ({minhas.filter((x) => situacaoContato(x) === s).length})</button>)}
      </div>
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Nenhuma mensagem.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((x) => {
              const [nome, cor] = SITUACAO[situacaoContato(x)];
              return (
                <li key={x.id}>
                  <span><b>{x.nome}</b><small className="muted">{x.assunto} · {fmtDate(x.criado_em)} {fmtTime(x.criado_em)}{x.encaminhada_nome ? ' · com ' + x.encaminhada_nome : ''}</small></span>
                  <span className="aa-lista-lado"><span className={'tag ' + cor}>{nome}</span><button className="btn peq" onClick={() => setAberta(x.id)}>Abrir</button></span>
                  <p>{x.mensagem}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {c && <Mensagem key={c.id} c={c} u={u} pode={podeEditar(u, 'contatos') || c.encaminhada_para === u.id} onClose={() => setAberta(null)} />}
    </>
  );
}

function Mensagem({ c, u, pode, onClose }: { c: ContatoSite; u: UsuarioEquipe; pode: boolean; onClose: () => void }) {
  const { rows: historico } = useFiltrado<ContatoHistorico>('contatos_historico', 'contato_id', c.id);
  const { rows: modelos } = useTable<Modelo>('modelos', podeVer(u, 'mensagens'));
  const diretores = useDiretores().filter((d) => d.id !== u.id && d.id !== c.encaminhada_para);
  const preencher = (t: string) => t.replaceAll('{nome}', (c.nome.split(' ').find((x) => !x.endsWith('.')) ?? c.nome)).replaceAll('{assunto}', c.assunto);
  const [texto, setTexto] = useState(preencher(PRONTAS[0].texto));
  const [para, setPara] = useState('');
  const [recado, setRecado] = useState('');
  const [busy, setBusy] = useState(false);
  const situacao = situacaoContato(c);
  const mover = async (acao: ContatoHistorico['acao'], t: string, aviso: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await moverContato(c, acao, u.nome, t, diretores.find((d) => d.id === para));
      flash(aviso); setRecado(''); setPara('');
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  const prontas = [...PRONTAS, ...modelos.filter((m) => (m.tipo === 'livre' || m.tipo === 'boas_vindas') && !/\{(mes|evento)\}/.test(m.texto))];
  return (
    <Modal titulo={c.assunto} onClose={() => !busy && onClose()} largo base={<>
      {pode && situacao === 'respondida' && <button className="btn" disabled={busy} onClick={() => mover('reabriu', '', 'Mensagem reaberta.')}>Reabrir</button>}
      <button className="btn" onClick={onClose}>Fechar</button>
      {pode && situacao !== 'respondida' && <button className="btn primario" disabled={busy} onClick={() => mover('respondeu', texto.trim(), 'Marcada como respondida.')}><CheckCircle2 size={16} /> Já respondi</button>}
    </>}>
      <p style={{ marginTop: 0 }}><b>{c.nome}</b> <span className={'tag ' + SITUACAO[situacao][1]}>{SITUACAO[situacao][0]}</span><br /><small className="muted">{[c.telefone && maskPhone(c.telefone), c.email, fmtDate(c.criado_em) + ' ' + fmtTime(c.criado_em)].filter(Boolean).join(' · ')}</small></p>
      <p style={{ whiteSpace: 'pre-line' }}>{c.mensagem}</p>
      {pode && situacao !== 'respondida' && (
        <>
          <div className="grade fc-bloco">
            <Campo label="Resposta pronta"><select defaultValue="0" onChange={(e) => setTexto(preencher(prontas[Number(e.target.value)].texto))}>{prontas.map((p, i) => <option key={i} value={i}>{p.nome}</option>)}</select></Campo>
            <Campo label="Texto da resposta" dica='Envie pelo WhatsApp ou e-mail e depois toque em "Já respondi".'><textarea rows={3} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} /></Campo>
            <div className="linha">
              {c.telefone && <a className="btn" href={waLink(c.telefone, texto)} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Enviar por WhatsApp</a>}
              {c.email && <a className="btn" href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent('ASPRA-MS: ' + c.assunto)}&body=${encodeURIComponent(texto)}`}><Mail size={15} /> Enviar por e-mail</a>}
            </div>
          </div>
          <div className="grade fc-bloco">
            <Campo label="Encaminhar para"><select value={para} onChange={(e) => setPara(e.target.value)}><option value="">Escolha o diretor</option>{diretores.map((d) => <option key={d.id} value={d.id}>{d.nome}{d.cargo ? ' · ' + d.cargo : ''}</option>)}</select></Campo>
            {para && <Campo label="Recado (opcional)"><input maxLength={500} value={recado} onChange={(e) => setRecado(e.target.value)} /></Campo>}
            {para && <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => mover('encaminhou', recado.trim(), 'Mensagem encaminhada.')}><Forward size={15} /> Encaminhar</button>}
          </div>
        </>
      )}
      <div className="fc-bloco">
        <b className="peq-txt"><History size={14} style={{ verticalAlign: -2 }} /> Histórico</b>
        {historico.length ? (
          <ul className="fc-historico">{[...historico].sort((a, b) => a.criado_em.localeCompare(b.criado_em)).map((h) => <li key={h.id}><small className="muted">{fmtDate(h.criado_em)} {fmtTime(h.criado_em)}</small> <b>{h.quem}</b> · {ACAO[h.acao]}{h.texto ? ': ' + h.texto : ''}</li>)}</ul>
        ) : <p className="muted peq-txt" style={{ margin: '6px 0 0' }}>Nenhuma movimentação ainda.</p>}
      </div>
    </Modal>
  );
}
