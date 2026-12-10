// Rotas por hash (#/noticias, #/painel/associados...). Funcionam em qualquer
// hospedagem estática, sem configuração de servidor.
import { useEffect, useState } from 'react';

function atual() {
  const clean = /^\/(noticias|parceiros)\/[^/]+\/?$/.test(window.location.pathname) ? window.location.pathname.replace(/\/$/, '') : '/';
  const h = window.location.hash.replace(/^#/, '') || clean;
  const [path, query = ''] = h.split('?');
  return { path: path || '/', query: new URLSearchParams(query) };
}

export function useRoute() {
  const [r, setR] = useState(atual);
  useEffect(() => {
    const fn = () => {
      setR(atual());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', fn);
    return () => window.removeEventListener('hashchange', fn);
  }, []);
  return r;
}

export const go = (path: string) => {
  if (window.location.pathname !== '/' || /^\/(noticias|parceiros)\/[^/?]+$/.test(path)) window.location.assign(href(path));
  else window.location.hash = path;
};
export const href = (path: string) => /^\/(noticias|parceiros)\/[^/?]+$/.test(path) ? path : (window.location.pathname === '/' ? '#' : '/#') + path;
