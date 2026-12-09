import { useState } from 'react';
import { Bell, Cake, Check, MessageCircle, Plus, Trash2, Wallet } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { fmtDate, fmtTime, isBirthdayToday, maskPhone, waLink } from '../lib/format';
import { remove, save, useTable } from '../lib/store';
import type { Associado, Aviso, ContatoSite, Modelo, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const mesAtual = () => new Date().toLocaleDateString('pt-BR', { month: 'long' });
const aplicar = (t: string, a: Associado, extra: Record<string, string> = {}) =>
  Object.entries({ nome: a.nome_guerra || a.nome.split(' ')[0], mes: mesAtual(), ...extra }).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), t);

export function Mensagens({ u }: { u: UsuarioEquipe }) {
  const { rows: assoc } = useTable<Associado>('associados');
  const { rows: modelos } = useTable<Modelo>('modelos');
  const { rows: avisos } = useTable<Aviso>('avisos');
  const [aba, setAba] = useState<'dia' | 'modelos' | 'avisos'>('dia');
  const [enviados, setEnviados] = useState<Set<string>>(new Set());
  const [modelo, setModelo] = useState<Partial<Modelo> | null>(null);
  const [aviso, setAviso] = useState<Partial<Aviso> | null>(null);
  const pode = podeEditar(u, 'mensagens');
  const m = (t: Modelo['tipo']) => modelos.find((x) => x.tipo === t)?.texto ?? '';
  const niver = assoc.filter((a) => isBirthdayToday(a.nascimento) && a.situacao !== 'falecido');
  const atrasados = assoc.filter((a) => a.situacao === 'inadimplente');
  const marcar = (id: string) => setEnviados((s) => new Set(s).add(id));

  const Linha = ({ a, texto, k }: { a: Associado; texto: string; k: string }) => (
    <div>
      <span style={{ flex: 1 }}>
        <b>{a.graduacao} {a.nome_guerra || a.nome}</b> <small className="muted">· {maskPhone(a.telefone ?? '')}</small>
        <br />
        <small className="muted" style={{ display: 'block', maxWidth: 620, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{texto}</small>
      </span>
      {enviados.has(k) ? <span className="tag verde"><Check size={12} /> aberto</span> : (
        <a className="btn peq primario" href={waLink(a.telefone, texto)} target="_blank" rel="noreferrer" onClick={() => marcar(k)}>
          <MessageCircle size={14} /> Enviar
        </a>
      )}
    </div>
  );

  return (
    <>
      <Barra titulo="Mensagens prontas" sub="Sem disparo automático e sem custo: um clique abre o WhatsApp da ASPRA com o texto pronto." />
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={aba === 'dia' ? 'ativo' : ''} onClick={() => setAba('dia')}>Lista do dia</button>
        <button className={aba === 'modelos' ? 'ativo' : ''} onClick={() => setAba('modelos')}>Modelos</button>
        <button className={aba === 'avisos' ? 'ativo' : ''} onClick={() => setAba('avisos')}>Avisos no app</button>
      </div>
      {aba === 'dia' && (
        <div className="grade" style={{ gap: 18 }}>
          <div className="bloco">
            <h2><Cake size={16} style={{ verticalAlign: -2 }} /> Aniversariantes de hoje ({niver.length})</h2>
            <div className="lista-simples">
              {niver.map((a) => <Linha key={a.id} a={a} k={'n' + a.id} texto={aplicar(m('aniversario'), a)} />)}
              {!niver.length && <div className="muted">Nenhum aniversariante hoje.</div>}
            </div>
          </div>
          <div className="bloco">
            <h2><Wallet size={16} style={{ verticalAlign: -2 }} /> Mensalidade em aberto ({atrasados.length})</h2>
            <div className="lista-simples">
              {atrasados.map((a) => <Linha key={a.id} a={a} k={'c' + a.id} texto={aplicar(m('cobranca'), a)} />)}
              {!atrasados.length && <div className="muted">Ninguém em atraso.</div>}
            </div>
            <p className="muted peq-txt" style={{ marginBottom: 0 }}>A lista de atrasados vem da situação no cadastro. Na etapa do Financeiro ela passa a sair da conciliação do Econsig e do Pix.</p>
          </div>
        </div>
      )}
      {aba === 'modelos' && (
        <div className="bloco">
          <div className="bloco-titulo">
            <h2>Modelos editáveis</h2>
            {pode && <button className="btn peq" onClick={() => setModelo({ tipo: 'livre', nome: '', texto: '' })}><Plus size={14} /> Novo modelo</button>}
          </div>
          <p className="muted peq-txt">Use {'{nome}'} para o nome de guerra, {'{mes}'} para o mês atual e {'{evento}'} para o nome do evento.</p>
          <div className="lista-simples">
            {modelos.map((x) => (
              <div key={x.id} style={{ cursor: pode ? 'pointer' : 'default' }} onClick={() => pode && setModelo(x)}>
                <span className="tag">{x.nome}</span>
                <span className="peq-txt" style={{ flex: 1 }}>{x.texto}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {aba === 'avisos' && (
        <div className="bloco">
          <div className="bloco-titulo">
            <h2><Bell size={16} style={{ verticalAlign: -2 }} /> Avisos na Área do Associado</h2>
            {pode && <button className="btn peq" onClick={() => setAviso({ publico: 'associados' })}><Plus size={14} /> Novo aviso</button>}
          </div>
          <div className="lista-simples">
            {avisos.map((v) => (
              <div key={v.id}>
                <span style={{ flex: 1 }}><b>{v.titulo}</b> <span className="data">· {fmtDate(v.criado_em)}</span><br /><small>{v.texto}</small></span>
                {pode && <button className="icone-btn" onClick={() => remove('avisos', v.id, u.nome)} aria-label="Excluir"><Trash2 size={16} /></button>}
              </div>
            ))}
            {!avisos.length && <Vazio>Nenhum aviso.</Vazio>}
          </div>
        </div>
      )}
      {modelo && (
        <Modal titulo="Modelo de mensagem" onClose={() => setModelo(null)} base={<>
          {modelo.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => { await remove('modelos', modelo.id!, u.nome); setModelo(null); }}>Excluir</button>}
          <button className="btn primario" onClick={async () => { await save('modelos', modelo, u.nome); flash('Modelo salvo.'); setModelo(null); }}>Salvar</button>
        </>}>
          <div className="grade">
            <Campo label="Nome"><input value={modelo.nome ?? ''} onChange={(e) => setModelo({ ...modelo, nome: e.target.value })} /></Campo>
            <Campo label="Tipo">
              <select value={modelo.tipo} onChange={(e) => setModelo({ ...modelo, tipo: e.target.value as Modelo['tipo'] })}>
                <option value="aniversario">Aniversário</option><option value="cobranca">Cobrança</option><option value="boas_vindas">Boas-vindas</option><option value="evento">Evento</option><option value="livre">Livre</option>
              </select>
            </Campo>
            <Campo label="Texto"><textarea value={modelo.texto ?? ''} onChange={(e) => setModelo({ ...modelo, texto: e.target.value })} /></Campo>
          </div>
        </Modal>
      )}
      {aviso && (
        <Modal titulo="Novo aviso" onClose={() => setAviso(null)} base={<button className="btn primario" onClick={async () => { if (!aviso.titulo) return; await save('avisos', aviso, u.nome); flash('Aviso publicado na Área do Associado.'); setAviso(null); }}>Publicar</button>}>
          <div className="grade">
            <Campo label="Título"><input value={aviso.titulo ?? ''} onChange={(e) => setAviso({ ...aviso, titulo: e.target.value })} /></Campo>
            <Campo label="Texto"><textarea value={aviso.texto ?? ''} onChange={(e) => setAviso({ ...aviso, texto: e.target.value })} /></Campo>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Contatos({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<ContatoSite>('contatos_site');
  const pode = podeEditar(u, 'contatos');
  return (
    <>
      <Barra titulo="Fale conosco" sub="Mensagens enviadas pelo formulário do site." />
      <div className="bloco">
        <div className="lista-simples">
          {rows.map((c) => (
            <div key={c.id} style={{ alignItems: 'flex-start', opacity: c.lida ? 0.6 : 1 }}>
              <span style={{ flex: 1 }}>
                <b>{c.nome}</b> <span className="tag">{c.assunto}</span> <span className="data">{fmtDate(c.criado_em)} {fmtTime(c.criado_em)}</span>
                <p style={{ margin: '6px 0 0' }}>{c.mensagem}</p>
                <small className="muted">{maskPhone(c.telefone ?? '')} {c.email && '· ' + c.email}</small>
              </span>
              <span className="linha">
                {c.telefone && <a className="btn peq" href={waLink(c.telefone, `Olá, ${c.nome.split(' ')[0]}! Aqui é a ASPRA-MS, sobre a sua mensagem pelo site.`)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Responder</a>}
                {pode && !c.lida && <button className="btn peq" onClick={() => save('contatos_site', { ...c, lida: true }, u.nome)}><Check size={14} /> Lida</button>}
              </span>
            </div>
          ))}
          {!rows.length && <Vazio>Nenhuma mensagem.</Vazio>}
        </div>
      </div>
    </>
  );
}
