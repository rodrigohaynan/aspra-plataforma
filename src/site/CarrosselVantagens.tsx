import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Gavel, Megaphone } from 'lucide-react';
import { artePadraoParceiro } from '../lib/parceirosArtes';
import { href } from '../lib/router';
import { miniatura } from '../lib/store';
import type { Noticia, Parceiro } from '../lib/types';

const TEMPO = 6500;

type Slide = { id: string; imagem?: string; icone: ReactNode; chamada: string; titulo: string; texto: string; botao: string; link: string };

/** Principais vantagens em cartões grandes: Wellhub, Jurídico e Notícias. O texto do Wellhub vem do cadastro; ele só sai se for ocultado no painel. */
export function CarrosselVantagens({ parceiros, noticia }: { parceiros: Parceiro[]; noticia?: Noticia }) {
  const wellhub = parceiros.filter((p) => /wellhub/i.test(p.nome));
  const p = wellhub.find((x) => x.ativo);
  const slides: Slide[] = [
    ...(p || !wellhub.length ? [{
      id: 'wellhub', imagem: artePadraoParceiro('Wellhub'), icone: <b>Wellhub</b>, chamada: 'Wellhub · Parceiro em destaque', titulo: p?.desconto || 'Benefício para associados',
      texto: p?.descricao?.split('\n')[0] ?? '', botao: 'Quero aproveitar', link: p ? '/parceiros/' + encodeURIComponent(p.id) : '/parceiros',
    }] : []),
    { id: 'juridico', icone: <Gavel aria-hidden="true" />, chamada: 'Jurídico', titulo: 'Assessoria jurídica para você', texto: 'Advogadas da associação para defesa disciplinar, criminal e administrativa, com acompanhamento do seu processo.', botao: 'Falar com o Jurídico', link: '/associado?ir=juridico' },
    { id: 'noticias', imagem: miniatura(noticia?.imagem), icone: <Megaphone aria-hidden="true" />, chamada: 'Notícias', titulo: 'Fique por dentro', texto: noticia ? 'Última notícia: ' + noticia.titulo : 'Tudo o que a ASPRA-MS está fazendo por você.', botao: 'Ver notícias', link: '/noticias' },
  ];
  const trilho = useRef<HTMLDivElement>(null);
  const [atual, setAtual] = useState(0);
  const [parado, setParado] = useState(false); // a pessoa mexeu: não passa mais sozinho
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
    if (parado || sobre || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => ir(atual + 1), TEMPO);
    return () => clearTimeout(t);
  });

  return (
    <div className="vantagens" role="region" aria-roledescription="carrossel" aria-label="Principais vantagens da ASPRA-MS"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setSobre(true)} onPointerLeave={() => setSobre(false)} onFocus={() => setSobre(true)} onBlur={() => setSobre(false)}>
      <div className="vantagens-janela">
        <div className="vantagens-trilho" ref={trilho} onTouchStart={() => setParado(true)} onScroll={(e) => setAtual(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {slides.map((s, i) => (
            <article key={s.id} className={'vantagem ' + s.id} aria-label={`${i + 1} de ${total}: ${s.chamada}`} inert={i !== atual}>
              <Figura key={s.imagem} imagem={s.imagem} icone={s.icone} />
              <div className="vantagem-texto">
                <small>{s.chamada}</small>
                <h2>{s.titulo}</h2>
                {s.texto && <p>{s.texto}</p>}
              </div>
              <a className="btn grande" href={href(s.link)}>{s.botao} <ArrowRight size={18} /></a>
            </article>
          ))}
        </div>
        <button type="button" className="carrossel-seta esq" aria-label="Vantagem anterior" onClick={() => escolher(atual - 1)}><ChevronLeft size={20} /></button>
        <button type="button" className="carrossel-seta dir" aria-label="Próxima vantagem" onClick={() => escolher(atual + 1)}><ChevronRight size={20} /></button>
      </div>
      <div className="vantagens-pontos">
        {slides.map((s, i) => <button key={s.id} type="button" className={i === atual ? 'ativo' : ''} aria-label={'Mostrar: ' + s.chamada} aria-current={i === atual} onClick={() => escolher(i)} />)}
      </div>
    </div>
  );
}

function Figura({ imagem, icone }: { imagem?: string; icone: ReactNode }) {
  const [falhou, setFalhou] = useState(false);
  return <span className="vantagem-figura">{imagem && !falhou ? <img src={imagem} alt="" loading="lazy" decoding="async" onError={() => setFalhou(true)} /> : icone}</span>;
}
