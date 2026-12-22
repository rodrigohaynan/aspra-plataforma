import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Bike, Dumbbell, FileText, Gavel, HeartPulse, ShieldCheck, UserRound, Waves } from 'lucide-react';
import { BRASAO_GRANDE, ORG } from '../lib/config';
import { ADVOGADOS_NO_SITE, ordenarAdvogados, type Advogado } from '../lib/atendimento';
import { href } from '../lib/router';
import { miniatura, useTable } from '../lib/store';
import type { Parceiro } from '../lib/types';

const TEMPO = 4000;

type Slide = { id: string; corpo: ReactNode; chamada: string; botao: string; curto: string; link: string };

/** Principais vantagens em cartões grandes: Wellhub e Jurídico. O do Wellhub segue a arte enviada pela diretoria e só sai se o parceiro for ocultado no painel; os advogados vêm de "Time jurídico no site". */
export function CarrosselVantagens({ parceiros }: { parceiros: Parceiro[] }) {
  const { rows: advogados } = useTable<Advogado>('advogados');
  const time = ordenarAdvogados(advogados.filter((a) => a.ativo && a.foto)).slice(0, ADVOGADOS_NO_SITE);
  const wellhub = parceiros.filter((p) => /wellhub/i.test(p.nome));
  const p = wellhub.find((x) => x.ativo);
  const slides: Slide[] = [
    ...(p || !wellhub.length ? [{
      id: 'wellhub', chamada: 'Wellhub', botao: 'Exercite sua saúde com o Wellhub!', curto: 'Aproveitar', link: p ? '/parceiros/' + encodeURIComponent(p.id) : '/parceiros', corpo: <Wellhub />,
    }] : []),
    {
      id: 'juridico', chamada: 'Jurídico', botao: 'Falar com o Jurídico', curto: 'Pedir ajuda', link: `https://wa.me/${ORG.whatsapp}?text=${encodeURIComponent('Olá! Quero falar com o Jurídico da ASPRA-MS.')}` /* por enquanto; depois da publicação, trocar por /associado?ir=juridico com o OK do Rodrigo */,
      corpo: <Juridico time={time} />,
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
            <article key={s.id} className={'vantagem ' + s.id} aria-label={`${i + 1} de ${total}: ${s.chamada}`} inert={i !== atual}>
              {s.corpo}
              <a className="btn grande" href={s.link.startsWith('http') ? s.link : href(s.link)} {...(s.link.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})} aria-label={s.botao}><span className="botao-largo">{s.botao}</span><span className="botao-curto" aria-hidden="true">{s.curto}</span> <ArrowRight size={18} /></a>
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

/** Arte aprovada pelo Rodrigo: verde-escuro, divisas e o punho com a balança do brasão. Com foto de advogado no painel, os retratos entram no lugar do punho. */
function Juridico({ time }: { time: Advogado[] }) {
  return (
    <>
      <svg className="jur-fundo" viewBox="0 0 1160 420" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="jur-cor" gradientUnits="userSpaceOnUse" x1="700" y1="0" x2="1090" y2="430"><stop offset=".12" stopColor="#00a859" /><stop offset="1" stopColor="#00aeef" /></linearGradient></defs>
        <path d="M608 0h552v420H608l132-210z" fill="url(#jur-cor)" />
        <path d="M447 0h30l132 210-132 210h-30l132-210z" fill="#0b4a28" />
        <path d="M491 0h30l132 210-132 210h-30l132-210z" fill="#00a859" />
        <path d="M535 0h30l132 210-132 210h-30l132-210z" fill="#00aeef" />
        <path d="M578 0h31l132 210-132 210h-31l132-210z" fill="#f5c22b" />
      </svg>
      <div className="jur-lado">
        {time.length ? (
          <ul className={'vantagem-time n' + time.length}>{time.map((a) => (
            <li key={a.id}><FotoAdvogado src={miniatura(a.foto ?? undefined)} nome={a.nome} /><span><b>{a.nome}</b>{(a.oab || a.area) && <small>{[a.oab, a.area].filter(Boolean).join(' · ')}</small>}</span></li>
          ))}</ul>
        ) : <img src="/brand/juridico-punho.svg" alt="" loading="lazy" decoding="async" />}
      </div>
      <div className="jur-texto">
        <small>Assessoria jurídica</small>
        <h2>Você não está sozinho</h2>
        <p>Conheça o time jurídico que orienta e defende o associado da ASPRA-MS.</p>
        <ul>
          <li><ShieldCheck aria-hidden="true" />Disciplinar</li>
          <li><Gavel aria-hidden="true" />Criminal</li>
          <li><FileText aria-hidden="true" />Administrativo</li>
        </ul>
      </div>
    </>
  );
}

export function FotoAdvogado({ src, nome = '' }: { src?: string; nome?: string }) {
  const [falhou, setFalhou] = useState('');
  return src && falhou !== src ? <img className="adv-foto" src={src} alt={nome} loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <span className="adv-foto vazia"><UserRound aria-hidden="true" /></span>;
}
