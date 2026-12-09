// Rotas por hash (#/noticias, #/painel/associados...). Funcionam em qualquer
// hospedagem estática, sem configuração de servidor.
import { useEffect, useState } from 'react';

function atual() {
  const h = window.location.hash.replace(/^#/, '') || '/';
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
  window.location.hash = path;
};
export const href = (path: string) => '#' + path;
