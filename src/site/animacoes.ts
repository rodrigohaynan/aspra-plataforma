// Movimento do SITE PÚBLICO (GSAP + ScrollTrigger, licença gratuita).
// Não é usado no painel, na Área do Associado nem no login.
// Regras: nada fica escondido se o JS falhar (o estado inicial é aplicado pelo próprio GSAP),
// celular recebe animações mais curtas e "prefers-reduced-motion" desliga tudo.
import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { telaAjustada } from '../lib/telaCelular';

gsap.registerPlugin(ScrollTrigger);

export const semMovimento = () => typeof window !== 'undefined' && (telaAjustada() || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const celular = () => window.matchMedia('(max-width: 640px)').matches;

/** Elementos que entram em sequência ao aparecer na tela. */
const ENTRADAS = [
  '.secao-titulo',
  '.cartoes > .cartao',
  '.servicos-grade > .servico',
  '.beneficios-grade > *',
  '.parceiros-grade > *',
  '.mini-agenda > *',
  '.agenda-lista > *',
  '.carrossel-caixa',
  '.faixa-cta',
  '.equipe-juridica > li',
  '.vantagens',
  '.numeros-item',
  '.aspra-marco',
  '.contato-canais > *',
  '.carteira-texto > *',
].join(',');

function prepararEntradas(raiz: HTMLElement) {
  const novos = gsap.utils.toArray<HTMLElement>(raiz.querySelectorAll(ENTRADAS)).filter((el) => !el.dataset.anim);
  if (!novos.length) return;
  novos.forEach((el) => (el.dataset.anim = '1'));
  const dist = celular() ? 16 : 28;
  gsap.set(novos, { autoAlpha: 0, y: dist });
  ScrollTrigger.batch(novos, {
    start: 'top 92%',
    once: true,
    onEnter: (lote) => gsap.to(lote, { autoAlpha: 1, y: 0, duration: celular() ? 0.45 : 0.7, ease: 'power3.out', stagger: 0.08, overwrite: true, clearProps: 'transform' }),
  });
}

/** Topo da página inicial: brasão surge, brilha e gira de leve com a rolagem; lema letra a letra. */
function animarTopo(raiz: HTMLElement) {
  const hero = raiz.querySelector<HTMLElement>('.hero-inicio');
  if (!hero || hero.dataset.anim) return;
  hero.dataset.anim = '1';
  const selo = raiz.querySelector('.numeros-selo');
  const brasao = selo?.querySelector('img');
  const letras = selo ? selo.querySelectorAll('.lema-linha > span') : [];
  const texto = hero.querySelectorAll('.cont > div:first-child > *');
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  tl.from(texto, { autoAlpha: 0, y: 24, duration: 0.7, stagger: 0.08 });
  // brasão surge girando e o lema aparece letra a letra
  if (brasao) tl.from(brasao, { autoAlpha: 0, scale: 0.4, rotateY: -360, duration: 1.4, ease: 'back.out(1.3)' }, 0.2);
  if (letras.length) tl.from(letras, { autoAlpha: 0, y: 12, duration: 0.35, stagger: 0.04 }, '-=0.5');
  // ao rolar, o brasão dá meia-volta e cresce um pouco (só no computador)
  if (brasao && !celular()) {
    gsap.to(brasao, { rotateY: 180, scale: 1.12, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.8 } });
  }
}

/** Números contando ao aparecer. */
function animarNumeros(raiz: HTMLElement) {
  raiz.querySelectorAll<HTMLElement>('.numeros-valor[data-alvo]').forEach((el) => {
    if (el.dataset.anim) return;
    el.dataset.anim = '1';
    const prefixo = el.dataset.prefixo ?? '';
    const obj = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => {
        const alvo = Number(el.dataset.alvo) || 0; // lido na hora: os convênios chegam do banco depois
        gsap.to(obj, { v: alvo, duration: celular() ? 1.2 : 1.8, ease: 'power2.out', onUpdate: () => { el.textContent = prefixo + Math.round(obj.v).toLocaleString('pt-BR'); }, onComplete: () => { el.textContent = prefixo + (Number(el.dataset.alvo) || alvo).toLocaleString('pt-BR'); } });
      },
    });
  });
}

/** Carteirinha: gira mostrando frente e verso conforme a rolagem (no celular, gira sozinha). */
function animarCarteira(raiz: HTMLElement) {
  const giro = raiz.querySelector<HTMLElement>('.carteira-giro');
  if (!giro || giro.dataset.anim) return;
  giro.dataset.anim = '1';
  if (celular()) {
    gsap.timeline({ repeat: -1, repeatDelay: 2.2, scrollTrigger: { trigger: giro, start: 'top 85%', toggleActions: 'play pause resume pause' } })
      .to(giro, { rotateY: 180, duration: 1, ease: 'power2.inOut', delay: 1.5 })
      .to(giro, { rotateY: 360, duration: 1, ease: 'power2.inOut', delay: 2.2 })
      .set(giro, { rotateY: 0 });
  } else {
    // frente parada, vira no meio do caminho, verso parado
    gsap.timeline({ scrollTrigger: { trigger: giro, start: 'top 80%', end: 'bottom 15%', scrub: 0.8 } })
      .fromTo(giro, { rotateY: -12 }, { rotateY: 0, duration: 0.35, ease: 'none' })
      .to(giro, { rotateY: 180, duration: 0.3, ease: 'power1.inOut' })
      .to(giro, { rotateY: 192, duration: 0.35, ease: 'none' });
  }
}

/** Liga o movimento nas páginas públicas. Reaplica quando o conteúdo chega do banco. */
export function useAnimacoesSite(path: string) {
  useEffect(() => {
    if (semMovimento()) return;
    const raiz = document.querySelector<HTMLElement>('main');
    if (!raiz) return;
    let t = 0;
    const aplicar = () => {
      animarTopo(raiz);
      animarNumeros(raiz);
      animarCarteira(raiz);
      prepararEntradas(raiz);
      ScrollTrigger.refresh();
    };
    const ctx = gsap.context(aplicar, raiz);
    const obs = new MutationObserver((ms) => {
      // Saída de elementos também conta: ao filtrar, os cartões que sobram sobem e precisam aparecer. Troca de texto (contadores) é ignorada.
      if (!ms.some((m) => [...m.addedNodes, ...m.removedNodes].some((n) => n.nodeType === 1))) return;
      window.clearTimeout(t);
      t = window.setTimeout(() => ctx.add(aplicar), 120);
    });
    obs.observe(raiz, { childList: true, subtree: true });
    return () => { obs.disconnect(); window.clearTimeout(t); ctx.revert(); raiz.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => delete el.dataset.anim); };
  }, [path]);
}
