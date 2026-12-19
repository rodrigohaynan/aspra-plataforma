import { href } from '../lib/router';
import { gerarArteAniversario } from '../lib/arteAniversario';
import { useState } from 'react';
import { Bell, Cake, Check, CheckCircle2, ImagePlus, MessageCircle, Plus, Share2, Trash2, Wallet, X } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { compressImage, errMsg, fmtDate, fmtTime, isBirthdayToday, maskPhone, todayIso, waLink } from '../lib/format';
import { remove, save, uploadImagem, useTable } from '../lib/store';
import type { Associado, Aviso, ContatoSite, EnvioMensagem, Modelo, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const mesAtual = () => new Date().toLocaleDateString('pt-BR', { month: 'long' });
const aplicar = (t: string, a: Associado, extra: Record<string, string> = {}) =>
  Object.entries({ nome: a.nome_guerra || a.nome.split(' ')[0], mes: mesAtual(), ...extra }).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), t);

/** Referência do envio: cobrança vale para o mês, aniversário para o ano (vale também o envio antecipado), os demais para o dia. */
export const refEnvio = (tipo: string) => (tipo === 'cobranca' ? todayIso().slice(0, 7) : tipo === 'aniversario' ? todayIso().slice(0, 4) : todayIso());
/** Último envio de um tipo para o associado na referência atual (mês da cobrança ou dia do aniversário). */
export const ultimoEnvio = (envios: EnvioMensagem[], associadoId: string, tipo: string) =>
  envios.filter((e) => e.associado_id === associadoId && e.tipo === tipo && e.referencia === refEnvio(tipo)).sort((x, y) => y.enviado_em.localeCompare(x.enviado_em))[0];
const quando = (e: EnvioMensagem) => `${fmtDate(e.enviado_em)} às ${fmtTime(e.enviado_em)}${e.enviado_por ? ' · ' + e.enviado_por : ''}`;

/** Compartilha imagem + texto pelo menu do celular (WhatsApp, etc.). Retorna false se o aparelho não permitir. */
async function compartilharImagem(url: string, texto: string): Promise<boolean> {
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], 'aspra-ms.' + (blob.type.includes('png') ? 'png' : 'jpg'), { type: blob.type || 'image/jpeg' });
    if (!navigator.canShare?.({ files: [file] })) return false;
    await navigator.share({ files: [file], text: texto });
    return true;
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return true;
    return false;
  }
}

export function Mensagens({ u }: { u: UsuarioEquipe }) {
  const { rows: assoc } = useTable<Associado>('associados');
  const { rows: modelos } = useTable<Modelo>('modelos');
  const { rows: avisos } = useTable<Aviso>('avisos');
  const { rows: envios } = useTable<EnvioMensagem>('mensagens_envios');
  const [aba, setAba] = useState<'dia' | 'modelos' | 'avisos'>('dia');
  const [modelo, setModelo] = useState<Partial<Modelo> | null>(null);
  const [aviso, setAviso] = useState<Partial<Aviso> | null>(null);
  const [verCobrados, setVerCobrados] = useState(false);
  const pode = podeEditar(u, 'mensagens');
  const podePago = podeEditar(u, 'associados');
  const mod = (t: Modelo['tipo']) => modelos.find((x) => x.tipo === t);
  const niver = assoc.filter((a) => isBirthdayToday(a.nascimento) && a.situacao !== 'falecido');
  const atrasados = assoc.filter((a) => a.situacao === 'inadimplente');
  const aCobrar = atrasados.filter((a) => !ultimoEnvio(envios, a.id, 'cobranca'));
  const cobrados = atrasados.filter((a) => ultimoEnvio(envios, a.id, 'cobranca'));

  const registrar = (a: Associado, tipo: string, comImagem: boolean) =>
    save('mensagens_envios', { associado_id: a.id, tipo, referencia: refEnvio(tipo), com_imagem: comImagem, enviado_por: u.nome, enviado_em: new Date().toISOString() }, u.nome).catch((e) => flash(errMsg(e), true));

  const marcarPago = async (a: Associado) => {
    if (!confirm(`Confirmar que ${a.nome_guerra || a.nome} pagou? A situação volta para Ativo e ele sai da lista de cobrança.`)) return;
    try { await save('associados', { id: a.id, situacao: 'ativo' }, u.nome); flash('Pagamento registrado: associado ativo.'); } catch (e) { flash(errMsg(e), true); }
  };

  const Linha = ({ a, tipo }: { a: Associado; tipo: Modelo['tipo'] }) => {
    const m = mod(tipo);
    const texto = aplicar(m?.texto ?? '', a);
    const ultimo = ultimoEnvio(envios, a.id, tipo);
    const textoComLink = m?.imagem && !m.imagem.startsWith('data:') ? texto + '\n\n' + m.imagem : texto;
    const enviar = (ev: React.MouseEvent) => {
      if (ultimo && !confirm(`${tipo === 'cobranca' ? 'Cobrança' : 'Mensagem'} já enviada em ${quando(ultimo)}. Enviar de novo?`)) { ev.preventDefault(); return; }
      registrar(a, tipo, false);
    };
    const enviarArte = async () => {
      if (ultimo && !confirm(`Já enviada em ${quando(ultimo)}. Enviar de novo?`)) return;
      try {
        const nome = [a.graduacao, a.nome_guerra || a.nome.split(' ').slice(0, 2).join(' ')].filter(Boolean).join(' ');
        const file = await gerarArteAniversario(nome, m?.imagem);
        if (navigator.canShare?.({ files: [file] })) {
          try { await navigator.share({ files: [file], text: texto }); } catch (e) { if ((e as Error)?.name !== 'AbortError') throw e; }
        } else {
          const url = URL.createObjectURL(file); const l = document.createElement('a'); l.href = url; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
          window.open(waLink(a.telefone, texto), '_blank', 'noopener');
          flash('Arte baixada: anexe no WhatsApp que abriu.');
        }
        registrar(a, tipo, true);
      } catch (e) { flash(errMsg(e), true); }
    };
    const enviarImagem = async () => {
      if (!m?.imagem) return;
      if (ultimo && !confirm(`Já enviada em ${quando(ultimo)}. Enviar de novo?`)) return;
      const ok = await compartilharImagem(m.imagem, texto);
      if (!ok) { window.open(waLink(a.telefone, textoComLink), '_blank', 'noopener'); flash('Este aparelho não anexa imagem: foi enviado o link da imagem junto com o texto.'); }
      registrar(a, tipo, true);
    };
    return (
      <div className={'msg-linha' + (ultimo ? ' enviada' : '')}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{a.graduacao} {a.nome_guerra || a.nome}</b> {a.telefone && <small className="muted">· {maskPhone(a.telefone)}</small>}
          {ultimo ? <small className="msg-status ok"><CheckCircle2 size={13} /> Enviada {quando(ultimo)}</small> : <small className="msg-status pendente">Não enviada{tipo === 'cobranca' ? ' neste mês' : ' hoje'}</small>}
          <small className="muted msg-previa">{texto}</small>
        </span>
        <span className="msg-acoes">
          {tipo === 'aniversario' ? <button className="btn peq" onClick={enviarArte} title="Arte com o nome do associado"><Share2 size={14} /> Com arte</button> : m?.imagem && <button className="btn peq" onClick={enviarImagem} title="Enviar com a imagem do modelo"><Share2 size={14} /> Com imagem</button>}
          <a className={'btn peq ' + (ultimo ? '' : 'primario')} href={waLink(a.telefone, textoComLink)} target="_blank" rel="noreferrer" onClick={enviar}>
            <MessageCircle size={14} /> {ultimo ? 'Reenviar' : 'Enviar'}
          </a>
          {tipo === 'cobranca' && podePago && <button className="btn peq" onClick={() => marcarPago(a)} title="Pagou: volta para Ativo"><CheckCircle2 size={14} /> Pagou</button>}
        </span>
      </div>
    );
  };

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
            <p className="peq-txt" style={{ marginTop: 0 }}><a href={href('/painel/aniversarios')}>Abrir envio de aniversários (WhatsApp Web, arte da Comunicação e antecipação de fim de semana e feriado) →</a></p>
            <div className="lista-simples">
              {niver.map((a) => <Linha key={a.id} a={a} tipo="aniversario" />)}
              {!niver.length && <div className="muted">Nenhum aniversariante hoje.</div>}
            </div>
          </div>
          <div className="bloco">
            <h2><Wallet size={16} style={{ verticalAlign: -2 }} /> Mensalidade em aberto ({atrasados.length})</h2>
            <div className="msg-resumo">
              <span className="tag ouro">{aCobrar.length} a cobrar neste mês</span>
              <span className="tag verde">{cobrados.length} já cobrado(s)</span>
            </div>
            <div className="lista-simples">
              {aCobrar.map((a) => <Linha key={a.id} a={a} tipo="cobranca" />)}
              {!atrasados.length && <div className="muted">Ninguém em atraso.</div>}
              {atrasados.length > 0 && !aCobrar.length && <div className="muted">Todos os atrasados já foram cobrados neste mês.</div>}
            </div>
            {cobrados.length > 0 && (
              <>
                <button className="btn link peq" onClick={() => setVerCobrados(!verCobrados)}>{verCobrados ? 'Ocultar' : 'Ver'} os {cobrados.length} já cobrados neste mês</button>
                {verCobrados && <div className="lista-simples">{cobrados.map((a) => <Linha key={a.id} a={a} tipo="cobranca" />)}</div>}
              </>
            )}
            <p className="muted peq-txt" style={{ marginBottom: 0 }}>Cada envio fica registrado com data e responsável. Quem pagou: toque em <b>Pagou</b> e ele sai da cobrança.</p>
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
                {x.imagem && <img className="modelo-mini" src={x.imagem} alt="Imagem do modelo" />}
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
            <ImagemModelo valor={modelo.imagem} onChange={(imagem) => setModelo({ ...modelo, imagem })} />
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

function ImagemModelo({ valor, onChange }: { valor?: string | null; onChange: (v: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  const escolher = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { onChange(await uploadImagem(await compressImage(f, 1280, 0.82), 'mensagens')); } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return (
    <Campo label="Imagem (opcional)" dica="Vai junto com o texto: no celular, pelo botão Com imagem; no computador, como link.">
      {valor ? (
        <div className="modelo-img">
          <img src={valor} alt="" />
          <button type="button" className="btn peq" onClick={() => onChange(null)}><X size={14} /> Remover</button>
        </div>
      ) : (
        <label className="btn peq" style={{ justifySelf: 'start' }}><ImagePlus size={14} /> {busy ? 'Enviando…' : 'Escolher imagem'}<input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => escolher(e.target.files?.[0])} /></label>
      )}
    </Campo>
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
