import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Bike, Dumbbell, HeartPulse, Gavel, Megaphone, UserRound, Waves } from 'lucide-react';
import { BRASAO_GRANDE } from '../lib/config';
import { ADVOGADOS_NO_SITE, ordenarAdvogados, type Advogado } from '../lib/atendimento';
import { fmtDate } from '../lib/format';
import { TEM_SIMULACAO } from '../lib/preview';
import { href } from '../lib/router';
import { miniatura, useTable } from '../lib/store';
import type { Noticia, Parceiro } from '../lib/types';

const TEMPO = 4000;

type Slide = { id: string; figura?: ReactNode; lado?: ReactNode; corpo?: ReactNode; chamada: string; titulo: string; texto: string; botao: string; link: string };

/** Só nas prévias, enquanto ninguém foi cadastrado: mostra onde entram as fotos. Em produção o cartão fica com o ícone. */
const LUGARES: Advogado[] = TEM_SIMULACAO ? [1, 2, 3].map((n) => ({ id: 'lugar' + n, nome: 'Nome do advogado(a)', oab: 'OAB/MS', area: '', ordem: n, ativo: true, criado_em: '' })) : [];

/** Principais vantagens em cartões grandes: Wellhub, Jurídico e Notícias. O do Wellhub segue a arte enviada pela diretoria e só sai se o parceiro for ocultado no painel; os advogados vêm de "Time jurídico no site". */
export function CarrosselVantagens({ parceiros, noticias }: { parceiros: Parceiro[]; noticias: Noticia[] }) {
  const { rows: advogados, loading } = useTable<Advogado>('advogados');
  const ativos = ordenarAdvogados(advogados.filter((a) => a.ativo)).slice(0, ADVOGADOS_NO_SITE);
  const time = ativos.length || loading ? ativos : LUGARES;
  const ultimas = noticias.slice(0, 3);
  const wellhub = parceiros.filter((p) => /wellhub/i.test(p.nome));
  const p = wellhub.find((x) => x.ativo);
  const slides: Slide[] = [
    ...(p || !wellhub.length ? [{
id: 'wellhub', chamada: 'Wellhub', titulo: '', texto: '', botao: 'Exercite sua saúde com o Wellhub!', link: p ? '/parceiros/' + encodeURIComponent(p.id) : '/parceiros', corpo: <Wellhub />,
    }] : []),
    {
      id: 'juridico', chamada: 'Jurídico', titulo: 'Conheça nosso time jurídico', texto: 'Defesa disciplinar, criminal e administrativa, com acompanhamento do seu processo.', botao: 'Falar com o Jurídico', link: '/associado?ir=juridico',
      ...(time.length ? {
        lado: <ul className={'vantagem-time n' + time.length}>{time.map((a) => (
          <li key={a.id}><FotoAdvogado src={miniatura(a.foto ?? undefined)} /><span><b>{a.nome}</b>{(a.oab || a.area) && <small>{[a.oab, a.area].filter(Boolean).join(' · ')}</small>}</span></li>
        ))}</ul>,
      } : { figura: <Figura icone={<Gavel aria-hidden="true" />} /> }),
    },
    {
      id: 'noticias', chamada: 'Notícias', titulo: 'Últimas da ASPRA-MS', texto: 'O que a associação está fazendo por você.', botao: 'Ver todas', link: '/noticias',
      ...(ultimas.length ? {
        lado: <ul className="vantagem-noticias">{ultimas.map((n) => (
          <li key={n.id}><a href={href('/noticias/' + encodeURIComponent(n.slug))}><Figura imagem={miniatura(n.imagem)} icone={<Megaphone aria-hidden="true" />} /><span><small>{fmtDate(n.publicada_em)}</small><b>{n.titulo}</b></span></a></li>
        ))}</ul>,
      } : { figura: <Figura icone={<Megaphone aria-hidden="true" />} /> }),
    },
  ];
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const [parado, setParado] = useState(false); // a pessoa mexeu: espera mais antes de voltar a passar sozinho
  const [sobre, setSobre] = useState(false);
  const total = slides.length;

  const ir = (i: number) => {
    const el = trilho.current;
    if (!el) return;
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: ((i + total) % total) * el.clientWidth, behavior: suave ? 'smooth' : 'auto' });
  };
  const escolher = (i: number) => { setParado(true); ir(i); };

  useEffect(() => {
    if (sobre || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => { setParado(false); ir(atual + 1); }, parado ? TEMPO * 3 : TEMPO);
    return () => clearTimeout(t);
  });

  return (
    <div className="vantagens" role="region" aria-roledescription="carrossel" aria-label="Principais vantagens da ASPRA-MS"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setSobre(true)} onPointerLeave={() => setSobre(false)} onFocus={() => setSobre(true)} onBlur={() => setSobre(false)}>
      <div className="vantagens-janela">
        <div className="vantagens-trilho" ref={trilho} onTouchStart={() => setParado(true)} onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {slides.map((s, i) => (
            <article key={s.id} className={'vantagem ' + s.id + (s.lado ? ' com-lado' : '')} aria-label={`${i + 1} de ${total}: ${s.chamada}`} inert={i !== atual}>
              {s.corpo ?? <>
                {s.figura}
                <div className="vantagem-texto">
                  <small>{s.chamada}</small>
                  <h2>{s.titulo}</h2>
                  {s.texto && <p>{s.texto}</p>}
                </div>
              </>}
              <a className="btn grande" href={href(s.link)}>{s.botao} <ArrowRight size={18} /></a>
              {s.lado}
            </article>
          ))}
        </div>
      </div>
      <div className="vantagens-pontos">
        {slides.map((s, i) => <button key={s.id} type="button" className={i === atual ? 'ativo' : ''} aria-label={'Mostrar: ' + s.chamada} aria-current={i === atual} onClick={() => escolher(i)} />)}
      </div>
    </div>
  );
}

function Wellhub() {
  return (
    <>
      <div className="wh-foto"><img src="/brand/wellhub-foto.webp" alt="" loading="lazy" decoding="async" /><img className="wh-brasao" src={BRASAO_GRANDE} alt="" loading="lazy" decoding="async" /></div>
      <div className="wh-texto">
        <img className="wh-logo" src="/brand/wellhub-logo.webp" alt="Wellhub" loading="lazy" decoding="async" />
        <h2>Bem-estar e qualidade de vida para o associado ASPRA-MS</h2>
        <ul>
          <li><span><Dumbbell aria-hidden="true" /></span>Academias</li>
          <li><span><HeartPulse aria-hidden="true" /></span>Atividades de bem-estar</li>
          <li><span><Waves aria-hidden="true" /></span>Natação</li>
          <li><span><Bike aria-hidden="true" /></span>e muito mais</li>
        </ul>
      </div>
    </>
  );
}

function Figura({ imagem, icone }: { imagem?: string; icone: ReactNode }) {
  const [falhou, setFalhou] = useState(false);
  return <span className="vantagem-figura">{imagem && !falhou ? <img src={imagem} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)} /> : icone}</span>;
}

export function FotoAdvogado({ src }: { src?: string }) {
  const [falhou, setFalhou] = useState('');
  return src && falhou !== src ? <img className="adv-foto" src={src} alt="" loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <span className="adv-foto vazia"><UserRound aria-hidden="true" /></span>;
}
