import { useMemo, useState } from 'react';
import { ArrowLeft, Copy, Facebook, MessageCircle, Share2 } from 'lucide-react';
import { Capa, flash, Vazio } from '../components/ui';
import { SITE_URL } from '../lib/config';
import { fmtDate, fmtDateLong } from '../lib/format';
import { href } from '../lib/router';
import { usePublico } from '../lib/store';
import { CATEGORIAS_NOTICIA, type Noticia } from '../lib/types';
import { PaginaTopo } from './Layout';

export const linkNoticia = (n: Pick<Noticia, 'slug'>) => new URL('/noticias/' + encodeURIComponent(n.slug), SITE_URL).href;

export function usePublicadas() {
  const { rows, loading } = usePublico<Noticia>('noticias');
  const pub = useMemo(
    () =>
      rows
        .filter((n) => n.publicada && !n.oculta && new Date(n.publicada_em) <= new Date())
        .sort((a, b) => b.publicada_em.localeCompare(a.publicada_em)),
    [rows],
  );
  return { noticias: pub, loading };
}

export function NoticiaCard({ n }: { n: Noticia }) {
  return (
    <a className="cartao" href={href('/noticias/' + encodeURIComponent(n.slug))}>
      <Capa src={n.imagem} categoria={n.categoria} alt={n.titulo} mini />
      <div className="corpo">
        <span className="data">{fmtDate(n.publicada_em)}</span>
        <h3>{n.titulo}</h3>
        <p>{n.resumo}</p>
      </div>
    </a>
  );
}

export function NoticiasPage({ categoria }: { categoria?: string }) {
  const { noticias, loading } = usePublicadas();
  const [cat, setCat] = useState(categoria ?? '');
  const lista = cat ? noticias.filter((n) => n.categoria === cat) : noticias;
  const [primeira, ...resto] = lista;
  const usadas = new Set(noticias.map((n) => n.categoria));
  return (
    <>
      <PaginaTopo
        kicker="Notícias"
        titulo="O que a ASPRA-MS está fazendo por você"
        texto="Representação, jurídico, parceiros, eventos e tudo o que acontece na associação."
      />
      <section className="secao">
        <div className="cont">
          <div className="filtros">
            <button className={'filtro' + (!cat ? ' ativo' : '')} onClick={() => setCat('')}>
              Todas
            </button>
            {CATEGORIAS_NOTICIA.filter((c) => usadas.has(c)).map((c) => (
              <button key={c} className={'filtro' + (cat === c ? ' ativo' : '')} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          {loading ? (
            <Vazio>Carregando…</Vazio>
          ) : !primeira ? (
            <Vazio>Nenhuma notícia nesta categoria ainda.</Vazio>
          ) : (
            <>
              <a className="destaque" href={href('/noticias/' + encodeURIComponent(primeira.slug))}>
                <Capa src={primeira.imagem} categoria={primeira.categoria} alt={primeira.titulo} />
                <div className="corpo">
                  <span className="data">{fmtDateLong(primeira.publicada_em)}</span>
                  <h3>{primeira.titulo}</h3>
                  <p className="muted">{primeira.resumo}</p>
                  <span className="btn primario" style={{ justifySelf: 'start' }}>
                    Ler notícia
                  </span>
                </div>
              </a>
              <div className="cartoes">
                {resto.map((n) => (
                  <NoticiaCard key={n.id} n={n} />
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

export function NoticiaPage({ slug }: { slug: string }) {
  const { noticias, loading } = usePublicadas();
  const n = noticias.find((x) => x.slug === slug);
  if (loading) return <Vazio>Carregando…</Vazio>;
  if (!n)
    return (
      <section className="secao">
        <div className="cont">
          <Vazio>
            Notícia não encontrada. <a href={href('/noticias')}>Ver todas as notícias</a>
          </Vazio>
        </div>
      </section>
    );
  const link = linkNoticia(n);
  const relacionadas = noticias.filter((x) => x.id !== n.id).slice(0, 3);
  const compartilhar = async () => {
    if (navigator.share) await navigator.share({ title: n.titulo, text: n.resumo, url: link }).catch(() => undefined);
    else {
      await navigator.clipboard.writeText(link);
      flash('Link copiado.');
    }
  };
  return (
    <section className="secao clara">
      <div className="cont">
        <article className="artigo">
          <a href={href('/noticias')} className="btn link">
            <ArrowLeft size={16} /> Notícias
          </a>
          <div className="linha" style={{ marginTop: 12 }}>
            <a className="tag verde" href={href('/noticias?c=' + encodeURIComponent(n.categoria))} style={{ textDecoration: 'none' }}>
              {n.categoria}
            </a>
            <span className="data">{fmtDateLong(n.publicada_em)}</span>
          </div>
          <h1>{n.titulo}</h1>
          <p className="lead">{n.resumo}</p>
          <Capa src={n.imagem} alt={n.titulo} />
          <div className="texto">
            {n.corpo.split(/\n{2,}/).map((p, i) => {
              const valor = p.trim();
              let url: URL | undefined;
              if (/^https?:\/\/\S+$/i.test(valor)) {
                try { url = new URL(valor); } catch { /* texto comum */ }
              }
              if (url && ['https:', 'http:'].includes(url.protocol)) {
                if (/\.(?:jpe?g|png|webp|gif|avif)$/i.test(url.pathname)) {
                  return <figure key={i} style={{ margin: '16px 0' }}><a href={url.href} target="_blank" rel="noreferrer"><img src={url.href} alt={`Foto da notícia: ${n.titulo}`} loading="lazy" style={{ maxWidth: '100%', height: 'auto', margin: '0 auto', borderRadius: 10 }} /></a></figure>;
                }
                return <p key={i} style={{ overflowWrap: 'anywhere' }}><a href={url.href} target="_blank" rel="noreferrer">{/\.(pdf|docx)$/i.test(url.pathname) ? 'Abrir documento: ' : ''}{valor}</a></p>;
              }
              return <p key={i}>{p}</p>;
            })}
          </div>
          <div className="compartilhar">
            <b style={{ marginRight: 6 }}>Compartilhe:</b>
            <a className="btn peq" href={`https://wa.me/?text=${encodeURIComponent(n.titulo + '\n' + link)}`} target="_blank" rel="noreferrer">
              <MessageCircle size={15} /> WhatsApp
            </a>
            <a className="btn peq" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer">
              <Facebook size={15} /> Facebook
            </a>
            <button
              className="btn peq"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                flash('Link copiado.');
              }}
            >
              <Copy size={15} /> Copiar link
            </button>
            <button className="btn peq" onClick={compartilhar}>
              <Share2 size={15} /> Mais
            </button>
          </div>
        </article>
        {relacionadas.length > 0 && (
          <div style={{ marginTop: 40 }}>
            <div className="secao-titulo">
              <h2 style={{ fontSize: 24 }}>Leia também</h2>
            </div>
            <div className="cartoes">
              {relacionadas.map((r) => (
                <NoticiaCard key={r.id} n={r} />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
