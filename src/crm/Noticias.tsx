import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, ExternalLink, Facebook, ImagePlus, Instagram, Megaphone, MessageCircle, Pencil, Plus, Share2, Trash2 } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { compressImage, errMsg, fmtDate, nowIso, slugify } from '../lib/format';
import { canvasBlob, desenharPost, FORMATOS, gerarLegenda, type Formato } from '../lib/social';
import { DEMO, miniatura, remove, save, uploadImagem, useTable } from '../lib/store';
import { CATEGORIAS_NOTICIA, type Noticia, type UsuarioEquipe } from '../lib/types';
import { linkNoticia } from '../site/Noticias';
import { Barra } from './Layout';

const localInput = (iso?: string) => {
  const d = iso ? new Date(iso) : new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function NoticiasAdmin({ u, nova }: { u: UsuarioEquipe; nova?: boolean }) {
  const { rows, loading } = useTable<Noticia>('noticias');
  const [edit, setEdit] = useState<Partial<Noticia> | null>(nova ? { categoria: 'Institucional', publicada: true } : null);
  const [post, setPost] = useState<Noticia | null>(null);
  const [q, setQ] = useState('');
  const pode = podeEditar(u, 'noticias');
  const lista = rows
    .filter((n) => !q || n.titulo.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.publicada_em.localeCompare(a.publicada_em));
  const antigas = rows.filter((n) => n.imagem && !n.imagem.startsWith('data:') && !/\/v2\/[\w-]+\.jpg$/.test(n.imagem));
  const [otimizando, setOtimizando] = useState('');
  const otimizar = async () => {
    if (otimizando || !confirm(`Gerar versões leves de ${antigas.length} imagem(ns)? É feito uma vez e deixa o site mais rápido.`)) return;
    let ok = 0;
    for (const [i, n] of antigas.entries()) {
      setOtimizando(`${i + 1}/${antigas.length}`);
      try {
        const blob = await (await fetch(n.imagem!)).blob();
        const dataUrl = await new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(blob); });
        await save('noticias', { id: n.id, imagem: await uploadImagem(dataUrl, 'noticias') }, u.nome);
        ok++;
      } catch { /* imagem de outro site sem permissão: fica como está */ }
    }
    setOtimizando('');
    flash(`${ok} de ${antigas.length} imagens otimizadas.`);
  };
  const status = (n: Noticia) => (!n.publicada ? ['Rascunho', ''] : new Date(n.publicada_em) > new Date() ? ['Agendada', 'azul'] : ['No site', 'verde']);

  return (
    <>
      <Barra titulo="Notícias e redes sociais" sub="Escreva uma vez: a notícia vai para o site e vira arte pronta para Instagram, Facebook e WhatsApp.">
        {pode && (
          <button className="btn primario" onClick={() => setEdit({ categoria: 'Institucional', publicada: true })}>
            <Plus size={16} /> Nova notícia
          </button>
        )}
      </Barra>
      <div className="bloco">
        <div className="linha" style={{ marginBottom: 12 }}>
          <input className="input" style={{ maxWidth: 360 }} placeholder="Buscar notícia" value={q} onChange={(e) => setQ(e.target.value)} />
          {pode && !DEMO && antigas.length > 0 && <button className="btn peq" style={{ marginLeft: 'auto' }} disabled={!!otimizando} onClick={otimizar}>{otimizando ? 'Otimizando ' + otimizando + '…' : `Deixar ${antigas.length} imagem(ns) mais leves`}</button>}
        </div>
        {loading ? <Vazio>Carregando…</Vazio> : (
          <div className="tabela-wrap">
            <table className="tabela tabela-noticias">
              <thead><tr><th style={{ width: 70 }}></th><th>Título</th><th>Categoria</th><th>Data</th><th>Situação</th><th></th></tr></thead>
              <tbody>
                {lista.map((n) => {
                  const [st, cor] = status(n);
                  return (
                    <tr key={n.id}>
                      <td>
                        <div style={{ width: 60, height: 40, borderRadius: 8, overflow: 'hidden', background: 'var(--verde-escuro)' }}>
                          {n.imagem && <img src={miniatura(n.imagem)} loading="lazy" decoding="async" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                        </div>
                      </td>
                      <td><b>{n.titulo}</b>{n.destaque && <span className="tag ouro" style={{ marginLeft: 6 }}>Destaque</span>}</td>
                      <td><span className="tag">{n.categoria}</span></td>
                      <td>{fmtDate(n.publicada_em)}</td>
                      <td><span className={'tag ' + cor}>{st}</span></td>
                      <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                        <button className="btn peq primario" onClick={() => setPost(n)}><Megaphone size={14} /> Gerar post</button>{' '}
                        {pode && <button className="icone-btn" style={{ display: 'inline-grid' }} title="Editar" onClick={() => setEdit(n)}><Pencil size={16} /></button>}
                        {n.publicada && <a className="icone-btn" style={{ display: 'inline-grid' }} title="Ver no site" href={linkNoticia(n)} target="_blank" rel="noreferrer"><ExternalLink size={16} /></a>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!lista.length && <Vazio>Nenhuma notícia.</Vazio>}
          </div>
        )}
      </div>
      {edit && (
        <Editor
          n={edit}
          u={u}
          todas={rows}
          onClose={() => setEdit(null)}
          onPost={(n) => {
            setEdit(null);
            setPost(n);
          }}
        />
      )}
      {post && <Estudio n={post} onClose={() => setPost(null)} />}
    </>
  );
}

function Editor({ n, u, todas, onClose, onPost }: { n: Partial<Noticia>; u: UsuarioEquipe; todas: Noticia[]; onClose: () => void; onPost: (n: Noticia) => void }) {
  const [f, setF] = useState<Partial<Noticia>>({ ...n, publicada_em: n.publicada_em ?? nowIso() });
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const up = (p: Partial<Noticia>) => setF((x) => ({ ...x, ...p }));
  const salvar = async (publicar: boolean, gerar = false) => {
    if (!f.titulo?.trim()) return setErro('Escreva o título.');
    if (!f.resumo?.trim()) return setErro('Escreva o resumo (é ele que aparece na arte e na legenda).');
    setBusy(true);
    try {
      let slug = f.slug || slugify(f.titulo);
      if (todas.some((x) => x.slug === slug && x.id !== f.id)) slug = slug + '-' + Date.now().toString(36).slice(-4);
      const imagem = f.imagem ? await uploadImagem(f.imagem, 'noticias') : undefined;
      const salvo = await save<Partial<Noticia>>('noticias', { ...f, slug, imagem, corpo: f.corpo ?? '', publicada: publicar, autor: f.autor ?? u.nome }, u.nome);
      flash(publicar ? 'Notícia publicada no site.' : 'Rascunho salvo.');
      if (gerar) onPost(salvo as Noticia);
      else onClose();
    } catch (e) {
      setErro(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const excluir = async () => {
    if (f.id && confirm('Excluir esta notícia do site?')) {
      await remove('noticias', f.id, u.nome);
      onClose();
    }
  };
  return (
    <Modal
      titulo={f.id ? 'Editar notícia' : 'Nova notícia'}
      onClose={onClose}
      largo
      base={
        <>
          {f.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={excluir}><Trash2 size={15} /> Excluir</button>}
          <button className="btn" onClick={() => salvar(false)} disabled={busy}>Salvar rascunho</button>
          <button className="btn" onClick={() => salvar(true)} disabled={busy}>Publicar no site</button>
          <button className="btn primario" onClick={() => salvar(true, true)} disabled={busy}><Megaphone size={15} /> Publicar e gerar post</button>
        </>
      }
    >
      <div className="post-preview">
        <div className="grade">
          <Campo label="Título" dica={`${f.titulo?.length ?? 0} caracteres · títulos curtos ficam melhores na arte`}>
            <input value={f.titulo ?? ''} onChange={(e) => up({ titulo: e.target.value })} placeholder="Ex.: Vitória do Jurídico: recurso deferido" />
          </Campo>
          <div className="grade g2">
            <Campo label="Categoria">
              <select value={f.categoria} onChange={(e) => up({ categoria: e.target.value as Noticia['categoria'] })}>
                {CATEGORIAS_NOTICIA.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Campo>
            <Campo label="Data de publicação" dica="Data futura = agendada">
              <input type="datetime-local" value={localInput(f.publicada_em)} onChange={(e) => up({ publicada_em: new Date(e.target.value).toISOString() })} />
            </Campo>
          </div>
          <Campo label="Resumo" dica={`${f.resumo?.length ?? 0}/220 · aparece no site, na arte e na legenda`}>
            <textarea style={{ minHeight: 70 }} maxLength={220} value={f.resumo ?? ''} onChange={(e) => up({ resumo: e.target.value })} />
          </Campo>
          <Campo label="Texto completo" dica="Separe os parágrafos com uma linha em branco">
            <textarea style={{ minHeight: 170 }} value={f.corpo ?? ''} onChange={(e) => up({ corpo: e.target.value })} />
          </Campo>
          <div className="linha">
            <label className="btn">
              <ImagePlus size={16} /> {f.imagem ? 'Trocar foto' : 'Foto de capa'}
              <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (file) up({ imagem: await compressImage(file, 1600) }); }} />
            </label>
            {f.imagem && <button className="btn link" onClick={() => up({ imagem: undefined })}>Remover foto</button>}
            <label className="check" style={{ marginLeft: 'auto' }}>
              <input type="checkbox" checked={!!f.destaque} onChange={(e) => up({ destaque: e.target.checked })} /> Destaque
            </label>
          </div>
          {erro && <div className="erro">{erro}</div>}
        </div>
        <div>
          <b className="peq-txt muted">Prévia da arte (feed)</b>
          <PostCanvas n={f as Noticia} formato="feed" />
        </div>
      </div>
    </Modal>
  );
}

function PostCanvas({ n, formato, chamada, resumo = true, canvasRef }: { n: Noticia; formato: Formato; chamada?: string; resumo?: boolean; canvasRef?: React.RefObject<HTMLCanvasElement | null> }) {
  const own = useRef<HTMLCanvasElement>(null);
  const ref = canvasRef ?? own;
  useEffect(() => {
    const t = setTimeout(() => {
      if (ref.current)
        desenharPost(ref.current, { titulo: n.titulo || 'Título da notícia', resumo: n.resumo || '', categoria: n.categoria || 'Institucional', imagem: n.imagem }, formato, { chamada, mostrarResumo: resumo }).catch(() => undefined);
    }, 150);
    return () => clearTimeout(t);
  }, [n.titulo, n.resumo, n.categoria, n.imagem, formato, chamada, resumo, ref]);
  return <canvas ref={ref} className="post-canvas" style={{ marginTop: 8, aspectRatio: `${FORMATOS[formato].w} / ${FORMATOS[formato].h}` }} />;
}

function Estudio({ n, onClose }: { n: Noticia; onClose: () => void }) {
  const [formato, setFormato] = useState<Formato>('feed');
  const [chamada, setChamada] = useState('Leia a matéria completa no site');
  const [resumo, setResumo] = useState(true);
  const link = linkNoticia(n);
  const legendaPadrao = useMemo(() => gerarLegenda(n, link), [n, link]);
  const [legenda, setLegenda] = useState(n.legenda_social || legendaPadrao);
  const canvas = useRef<HTMLCanvasElement>(null);
  const nomeArq = (f: Formato) => `aspra-${n.slug.slice(0, 40)}-${f}.png`;

  const baixar = async (f: Formato = formato) => {
    const c = f === formato && canvas.current ? canvas.current : document.createElement('canvas');
    if (c !== canvas.current) await desenharPost(c, n, f, { chamada, mostrarResumo: resumo });
    const blob = await canvasBlob(c);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nomeArq(f);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const copiar = async () => {
    await navigator.clipboard.writeText(legenda);
    flash('Legenda copiada. Cole no Instagram ou Facebook.');
  };
  const compartilhar = async () => {
    try {
      const blob = await canvasBlob(canvas.current!);
      const file = new File([blob], nomeArq(formato), { type: 'image/png' });
      await navigator.clipboard.writeText(legenda).catch(() => undefined);
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text: legenda, title: n.titulo });
      } else {
        await baixar();
        flash('Imagem baixada e legenda copiada. No celular, este botão abre direto o Instagram/WhatsApp.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') flash(errMsg(e), true);
    }
  };
  const salvarLegenda = async () => {
    await save('noticias', { ...n, legenda_social: legenda });
    flash('Legenda salva junto da notícia.');
  };

  return (
    <Modal titulo="Post para as redes" onClose={onClose} largo>
      <div className="post-preview">
        <div>
          <div className="seg" style={{ marginBottom: 6 }}>
            {(Object.keys(FORMATOS) as Formato[]).map((f) => (
              <button key={f} className={formato === f ? 'ativo' : ''} onClick={() => setFormato(f)}>{FORMATOS[f].nome}</button>
            ))}
          </div>
          <div className="muted peq-txt">{FORMATOS[formato].uso} · {FORMATOS[formato].w}×{FORMATOS[formato].h}px</div>
          <div style={{ maxWidth: formato === 'story' ? 340 : 480 }}>
            <PostCanvas n={n} formato={formato} chamada={chamada} resumo={resumo} canvasRef={canvas} />
          </div>
        </div>
        <div className="grade" style={{ alignContent: 'start' }}>
          <h3 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>{n.titulo}</h3>
          <div className="grade g2">
            <Campo label="Texto do botão dourado"><input value={chamada} onChange={(e) => setChamada(e.target.value)} /></Campo>
            <label className="check" style={{ alignSelf: 'end', paddingBottom: 10 }}>
              <input type="checkbox" checked={resumo} onChange={(e) => setResumo(e.target.checked)} /> Mostrar resumo na arte
            </label>
          </div>
          <Campo label="Legenda pronta">
            <textarea className="legenda-box" style={{ minHeight: 230 }} value={legenda} onChange={(e) => setLegenda(e.target.value)} />
          </Campo>
          <div className="linha">
            <button className="btn primario" onClick={compartilhar}><Share2 size={15} /> Compartilhar</button>
            <button className="btn" onClick={() => baixar()}><Download size={15} /> Baixar imagem</button>
            <button className="btn" onClick={copiar}><Copy size={15} /> Copiar legenda</button>
          </div>
          <div className="linha">
            <button className="btn peq" onClick={async () => { for (const f of Object.keys(FORMATOS) as Formato[]) await baixar(f); }}>Baixar os 3 formatos</button>
            <a className="btn peq" href={`https://wa.me/?text=${encodeURIComponent(n.titulo + '\n\n' + n.resumo + '\n\n' + link)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} /> WhatsApp</a>
            <a className="btn peq" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer"><Facebook size={14} /> Facebook</a>
            <a className="btn peq" href="https://www.instagram.com/" target="_blank" rel="noreferrer"><Instagram size={14} /> Instagram</a>
            {legenda !== (n.legenda_social || legendaPadrao) && <button className="btn peq link" onClick={salvarLegenda}>Salvar legenda</button>}
          </div>
          <p className="muted peq-txt" style={{ margin: 0 }}>
            No celular, <b>Compartilhar</b> abre o Instagram, o WhatsApp ou o Facebook com a arte; a legenda já fica copiada para colar.
          </p>
        </div>
      </div>
    </Modal>
  );
}
