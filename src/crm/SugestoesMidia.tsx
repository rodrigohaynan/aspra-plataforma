import { useState } from 'react';
import { ImagePlus, Plus } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { compressImage, errMsg, fmtDate } from '../lib/format';
import { STATUS_SUGESTAO, TIPO_SUGESTAO, cuidaSugestoesMidia, eDiretor, enviarSugestaoMidia, type SugestaoMidia } from '../lib/pedidos';
import { href } from '../lib/router';
import { atualizar, miniatura, uploadImagem, useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

/** Os diretores sugerem; Comunicação, Presidência e Secretaria respondem. Cada diretor vê só as próprias. */
export function SugestoesMidia({ u }: { u: UsuarioEquipe }) {
  const { rows, loading, error } = useTable<SugestaoMidia>('sugestoes_midia');
  const cuida = cuidaSugestoesMidia(u);
  const [todas, setTodas] = useState(!cuida);
  const [nova, setNova] = useState(false);
  const [resp, setResp] = useState<SugestaoMidia | null>(null);
  const aberta = (s: SugestaoMidia) => s.status === 'nova' || s.status === 'producao';
  const lista = rows.filter((s) => (cuida || s.autor_id === u.id) && (todas || aberta(s))).sort((a, b) => Number(aberta(b)) - Number(aberta(a)) || b.criado_em.localeCompare(a.criado_em));
  return (
    <>
      <Barra titulo="Sugestões de notícias e mídias" sub={cuida ? 'O que os diretores pediram para publicar ou alterar.' : 'Sugira uma notícia, um post ou uma alteração. A Comunicação responde aqui.'}>
        {eDiretor(u) && <button className="btn primario" onClick={() => setNova(true)}><Plus size={16} /> Nova sugestão</button>}
      </Barra>
      {cuida && <div className="seg desp-filtro"><button className={!todas ? 'ativo' : ''} onClick={() => setTodas(false)}>Em aberto</button><button className={todas ? 'ativo' : ''} onClick={() => setTodas(true)}>Todas</button></div>}
      <div className="bloco">
        {error ? <p className="erro">{error}</p> : loading ? <Vazio>Carregando…</Vazio> : !lista.length ? <Vazio>Nenhuma sugestão{todas ? ' ainda' : ' em aberto'}.</Vazio> : (
          <ul className="aa-lista">
            {lista.map((s) => (
              <li key={s.id}>
                <span><b>{s.titulo}</b><small className="muted">{TIPO_SUGESTAO[s.tipo]} · {cuida ? s.autor_nome + ' · ' : ''}{fmtDate(s.criado_em)}</small></span>
                <span className="aa-lista-lado"><span className={'tag ' + STATUS_SUGESTAO[s.status][1]}>{STATUS_SUGESTAO[s.status][0]}</span></span>
                {s.texto && <p>{s.texto}</p>}
                {s.resposta && <p className="aa-resposta"><b>{s.respondido_por ?? 'Comunicação'}:</b> {s.resposta}</p>}
                {(cuida || s.link || s.imagem) && (
                  <span className="linha">
                    {s.imagem && <a href={s.imagem} target="_blank" rel="noreferrer"><img className="sm-foto" src={miniatura(s.imagem)} alt="Imagem enviada" loading="lazy" /></a>}
                    {s.link && <a className="btn peq" href={s.link} target="_blank" rel="noreferrer">Abrir link</a>}
                    {cuida && s.tipo === 'noticia' && aberta(s) && <a className="btn peq" href={href('/painel/noticias?sugestao=' + encodeURIComponent(s.id))}>Criar notícia</a>}
                    {cuida && <button className="btn peq" onClick={() => setResp(s)}>{s.status === 'nova' ? 'Responder' : 'Atualizar'}</button>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {nova && <Nova u={u} onClose={() => setNova(false)} />}
      {resp && <Responder s={resp} u={u} onClose={() => setResp(null)} />}
    </>
  );
}

function Nova({ u, onClose }: { u: UsuarioEquipe; onClose: () => void }) {
  const [f, setF] = useState<{ tipo: SugestaoMidia['tipo']; titulo: string; texto: string; link: string; imagem: string }>({ tipo: 'noticia', titulo: '', texto: '', link: '', imagem: '' });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if (f.titulo.trim().length < 3) return setErro('Escreva um título curto.');
    if (!f.texto.trim()) return setErro('Conte o que deve ser publicado ou alterado.');
    const link = f.link.trim() && !/^https?:\/\//i.test(f.link.trim()) ? 'https://' + f.link.trim() : f.link.trim();
    setBusy(true); setErro('');
    try {
      await enviarSugestaoMidia(u, { tipo: f.tipo, titulo: f.titulo.trim(), texto: f.texto.trim(), link, imagem: f.imagem ? await uploadImagem(f.imagem, 'sugestoes') : null });
      flash('Sugestão enviada à Comunicação.');
      onClose();
    } catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo="Nova sugestão" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Enviando…' : 'Enviar sugestão'}</button></>}>
      <div className="grade">
        <Campo label="O que é"><select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as SugestaoMidia['tipo'] })}>{Object.entries(TIPO_SUGESTAO).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo label="Título *"><input maxLength={160} value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></Campo>
        <Campo label={f.tipo === 'alteracao' ? 'O que está publicado e como deve ficar *' : 'Conte os detalhes *'}><textarea rows={5} maxLength={3000} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} /></Campo>
        <Campo label="Link (opcional)"><input inputMode="url" maxLength={480} value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></Campo>
        <div className="linha">
          {f.imagem && <img className="sm-foto" src={f.imagem} alt="Imagem escolhida" />}
          <label className="btn peq"><ImagePlus size={14} /> {f.imagem ? 'Trocar imagem' : 'Incluir imagem'}<input type="file" accept="image/*" hidden disabled={busy} onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; try { const imagem = await compressImage(x, 1600); setF((y) => ({ ...y, imagem })); } catch (er) { flash(errMsg(er), true); } }} /></label>
          {f.imagem && <button type="button" className="btn peq" onClick={() => setF({ ...f, imagem: '' })}>Remover</button>}
        </div>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}

function Responder({ s, u, onClose }: { s: SugestaoMidia; u: UsuarioEquipe; onClose: () => void }) {
  const [status, setStatus] = useState<SugestaoMidia['status']>(s.status === 'nova' ? 'producao' : s.status);
  const [resposta, setResposta] = useState(s.resposta ?? '');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const salvar = async () => {
    if (busy) return;
    if (status === 'recusada' && !resposta.trim()) return setErro('Informe o motivo para quem sugeriu.');
    setBusy(true); setErro('');
    try { await atualizar('sugestoes_midia', s.id, { status, resposta: resposta.trim() || null, respondido_por: u.nome }); flash('Resposta salva.'); onClose(); }
    catch (e) { setErro(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal titulo="Responder sugestão" onClose={() => !busy && onClose()} base={<><button className="btn" disabled={busy} onClick={onClose}>Voltar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button></>}>
      <p style={{ marginTop: 0 }}><b>{s.titulo}</b><br /><small className="muted">{s.autor_nome}</small></p>
      <div className="grade">
        <Campo label="Situação"><select value={status} onChange={(e) => setStatus(e.target.value as SugestaoMidia['status'])}>{Object.entries(STATUS_SUGESTAO).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select></Campo>
        <Campo label={status === 'recusada' ? 'Motivo *' : 'Resposta (opcional)'} dica="Quem sugeriu lê este texto."><textarea rows={3} maxLength={1000} value={resposta} onChange={(e) => setResposta(e.target.value)} /></Campo>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
    </Modal>
  );
}
