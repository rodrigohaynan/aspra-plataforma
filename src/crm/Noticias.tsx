import { useState } from 'react';
import { ExternalLink, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Campo, flash, Modal, Vazio } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { campoParaIso, isoParaCampo, compressImage, errMsg, fmtDate, nowIso, slugify } from '../lib/format';
import { DEMO, miniatura, remove, save, uploadImagem, useTable } from '../lib/store';
import { CATEGORIAS_NOTICIA, type Noticia, type UsuarioEquipe } from '../lib/types';
import { linkNoticia } from '../site/Noticias';
import { Barra } from './Layout';
import { BRASAO } from '../lib/config';

const localInput = (iso?: string) => isoParaCampo(iso || new Date().toISOString());

export function NoticiasAdmin({ u, nova }: { u: UsuarioEquipe; nova?: boolean }) {
  const { rows, loading } = useTable<Noticia>('noticias');
  const [edit, setEdit] = useState<Partial<Noticia> | null>(nova ? { categoria: 'Institucional', publicada: true } : null);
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
      <Barra titulo="Notícias" sub="Escreva a notícia e publique no site.">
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
                        <div style={{ width: 60, height: 40, borderRadius: 8, overflow: 'hidden', background: '#eef2ef' }}>
                          {n.imagem ? <img src={miniatura(n.imagem)} loading="lazy" decoding="async" alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={BRASAO} alt="" className="noticia-sem-foto" />}
                        </div>
                      </td>
                      <td><b>{n.titulo}</b>{n.destaque && <span className="tag ouro" style={{ marginLeft: 6 }}>Destaque</span>}</td>
                      <td><span className="tag">{n.categoria}</span></td>
                      <td>{fmtDate(n.publicada_em)}</td>
                      <td><span className={'tag ' + cor}>{st}</span></td>
                      <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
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
        />
      )}
    </>
  );
}

function Editor({ n, u, todas, onClose }: { n: Partial<Noticia>; u: UsuarioEquipe; todas: Noticia[]; onClose: () => void }) {
  const [f, setF] = useState<Partial<Noticia>>({ ...n, publicada_em: n.publicada_em ?? nowIso() });
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const up = (p: Partial<Noticia>) => setF((x) => ({ ...x, ...p }));
  const salvar = async (publicar: boolean) => {
    if (!f.titulo?.trim()) return setErro('Escreva o título.');
    if (!f.resumo?.trim()) return setErro('Escreva o resumo (aparece na lista de notícias do site).');
    setBusy(true);
    try {
      let slug = f.slug || slugify(f.titulo);
      if (todas.some((x) => x.slug === slug && x.id !== f.id)) slug = slug + '-' + Date.now().toString(36).slice(-4);
      const imagem = f.imagem ? await uploadImagem(f.imagem, 'noticias') : undefined;
      await save<Partial<Noticia>>('noticias', { ...f, slug, imagem, corpo: f.corpo ?? '', publicada: publicar, autor: f.autor ?? u.nome }, u.nome);
      flash(publicar ? 'Notícia publicada no site.' : 'Rascunho salvo.');
      onClose();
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
          <button className="btn primario" onClick={() => salvar(true)} disabled={busy}>Publicar no site</button>
        </>
      }
    >
      <div className="post-preview">
        <div className="grade">
          <Campo label="Título" dica={`${f.titulo?.length ?? 0} caracteres`}>
            <input value={f.titulo ?? ''} onChange={(e) => up({ titulo: e.target.value })} placeholder="Ex.: Vitória do Jurídico: recurso deferido" />
          </Campo>
          <div className="grade g2">
            <Campo label="Categoria">
              <select value={f.categoria} onChange={(e) => up({ categoria: e.target.value as Noticia['categoria'] })}>
                {CATEGORIAS_NOTICIA.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Campo>
            <Campo label="Data de publicação" dica="Data futura = agendada">
              <input type="datetime-local" value={localInput(f.publicada_em)} onChange={(e) => { const v = campoParaIso(e.target.value); if (v) up({ publicada_em: v }); }} />
            </Campo>
          </div>
          <Campo label="Resumo" dica={`${f.resumo?.length ?? 0}/220 · aparece na lista de notícias`}>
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
          <b className="peq-txt muted">Foto de capa</b>
          <div className="noticia-capa-previa">{f.imagem ? <img src={f.imagem} alt="" /> : <span>Sem foto: o site mostra o brasão</span>}</div>
        </div>
      </div>
    </Modal>
  );
}
