// Rotas por hash (#/noticias, #/painel/associados...). Funcionam em qualquer
// hospedagem estática, sem configuração de servidor.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

function atual() {
  const clean = /^\/(noticias|parceiros)\/[^/]+\/?$/.test(window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '/';
  const h = window.location.hash.replace(/^#/, '') || clean;
  const [path, query = ''] = h.split('?');
  return { path: path || '/', query: new URLSearchParams(query) };
}

export function useRoute() {
  const [r, setR] = useState(atual);
  useEffect(() => {
    const fn = () => setR(atual());
    window.addEventListener('hashchange', fn);
    return () => window.removeEventListener('hashchange', fn);
  }, []);
  return r;
}

/** Salto imediato, para quando a tela muda inteira. */
export const irAoTopo = () => window.scrollTo({ top: 0, behavior: 'instant' });

/**
 * Toda troca de página começa do topo. Usar uma vez só, no App, com o valor de useRoute().
 * O salto é imediato, depois de a página nova ser desenhada: com a rolagem suave do CSS, o
 * ScrollTrigger (animacoes.ts) cortava o movimento no meio e a página abria no fim.
 */
export function useAbrirNoTopo(rota: ReturnType<typeof useRoute>) {
  const anterior = useRef(rota);
  useLayoutEffect(() => {
    if (anterior.current === rota) return; // primeira abertura: o navegador cuida da posição
    anterior.current = rota;
    irAoTopo();
  }, [rota]);
  // Link para a página em que a pessoa já está: o endereço não muda e o navegador não faria nada.
  useEffect(() => {
    const fn = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || !a.hash.startsWith('#/') || a.href !== window.location.href) return;
      window.dispatchEvent(new Event('hashchange'));
    };
    document.addEventListener('click', fn);
    return () => document.removeEventListener('click', fn);
  }, []);
}

export const go = (path: string) => {
  if (window.location.pathname !== '/' || /^\/(noticias|parceiros)\/[^/?]+$/.test(path)) window.location.assign(href(path));
  else window.location.hash = path;
};
export const href = (path: string) => /^\/(noticias|parceiros)\/[^/?]+$/.test(path) ? path : (window.location.pathname === '/' ? '#' : '/#') + path;
