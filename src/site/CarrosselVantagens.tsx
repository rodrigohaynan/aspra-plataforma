import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Bike, Dumbbell, FileText, Gavel, HeartPulse, ShieldCheck, UserRound, Waves } from 'lucide-react';
import { BRASAO_GRANDE } from '../lib/config';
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
      id: 'juridico', chamada: 'Jurídico', botao: 'Falar com o Jurídico', curto: 'Pedir ajuda', link: '/associado?ir=juridico',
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
              <a className="btn grande" href={href(s.link)} aria-label={s.botao}><span className="botao-largo">{s.botao}</span><span className="botao-curto" aria-hidden="true">{s.curto}</span> <ArrowRight size={18} /></a>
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

/** Balança dourada até haver foto de advogado no painel; com foto, os retratos entram no lugar dela. */
function Juridico({ time }: { time: Advogado[] }) {
  return (
    <>
      <div className="jur-arte">
        <svg className="jur-divisas" viewBox="0 0 640 360" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
          <defs><linearGradient id="jur-fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0f5f9e" /><stop offset="1" stopColor="#062a4d" /></linearGradient></defs>
          <path d="M100-10h560v380H100l90-190z" fill="url(#jur-fundo)" />
          <path d="M4-10h26l90 190-90 190H4l90-190z" fill="#00a859" />
          <path d="M36-10h26l90 190-90 190H36l90-190z" fill="#00afef" />
          <path d="M68-10h26l90 190-90 190H68l90-190z" fill="#ffcf00" />
        </svg>
        {time.length ? (
          <ul className={'vantagem-time n' + time.length}>{time.map((a) => (
            <li key={a.id}><FotoAdvogado src={miniatura(a.foto ?? undefined)} nome={a.nome} /><span><b>{a.nome}</b>{(a.oab || a.area) && <small>{[a.oab, a.area].filter(Boolean).join(' · ')}</small>}</span></li>
          ))}</ul>
        ) : <Balanca />}
      </div>
      <div className="wh-texto">
        <h2>Você não está sozinho</h2>
        <p>Conheça nosso time jurídico</p>
        <ul>
          <li><span><ShieldCheck aria-hidden="true" /></span>Disciplinar</li>
          <li><span><Gavel aria-hidden="true" /></span>Criminal</li>
          <li><span><FileText aria-hidden="true" /></span>Administrativa</li>
        </ul>
      </div>
    </>
  );
}

function Balanca() {
  const prato = (x: number, lado: string) => (
    <g className={'bal-prato ' + lado}>
      <path d={`M${x} 56 ${x - 40} 138M${x} 56l40 82M${x} 56v82`} fill="none" stroke="#f4cf62" strokeWidth="2.5" />
      <path d={`M${x - 48} 138h96c-4 24-22 35-48 35s-44-11-48-35z`} fill="url(#jur-ouro)" />
      <rect x={x - 51} y="134" width="102" height="7" rx="3.5" fill="#ffe9a3" />
      <circle cx={x} cy="56" r="6" fill="#ffe9a3" />
    </g>
  );
  return (
    <svg className="jur-balanca" viewBox="0 0 300 250" aria-hidden="true">
      <defs><linearGradient id="jur-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe48f" /><stop offset=".5" stopColor="#f0b92d" /><stop offset="1" stopColor="#b97d10" /></linearGradient></defs>
      <path d="M144 40h12l5 172h-22z" fill="url(#jur-ouro)" />
      <path d="M92 240c4-20 24-30 58-30s54 10 58 30z" fill="url(#jur-ouro)" />
      <rect x="82" y="236" width="136" height="10" rx="5" fill="#ffe08a" />
      <g className="bal-braco">
        <path d="M54 52c40-3 66 2 96-12 30 14 56 9 96 12v8c-40-1-66 4-96-4-30 8-56 3-96 4z" fill="url(#jur-ouro)" />
        {prato(58, 'esq')}
        {prato(242, 'dir')}
      </g>
      <circle cx="150" cy="46" r="14" fill="url(#jur-ouro)" /><circle cx="150" cy="46" r="6" fill="#0b3a66" />
      <path d="M150 8l7 16h-14z" fill="#ffe08a" />
    </svg>
  );
}

export function FotoAdvogado({ src, nome = '' }: { src?: string; nome?: string }) {
  const [falhou, setFalhou] = useState('');
  return src && falhou !== src ? <img className="adv-foto" src={src} alt={nome} loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <span className="adv-foto vazia"><UserRound aria-hidden="true" /></span>;
}
