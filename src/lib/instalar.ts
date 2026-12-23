// Convite para instalar o app. O Chrome só mostra o convite dele quando quer; aqui guardamos o pedido
// para o nosso botão funcionar sempre que o aparelho permitir.
import { useEffect, useState } from 'react';

interface PedidoInstalacao extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
let pedido: PedidoInstalacao | null = null;
let instalou = false;
const subs = new Set<() => void>();
const avisar = () => subs.forEach((f) => f());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pedido = e as PedidoInstalacao;
  avisar();
});
window.addEventListener('appinstalled', () => {
  pedido = null;
  instalou = true;
  avisar();
});

const ua = navigator.userAgent;
/** Aberto pelo ícone do app (não pelo navegador). */
const noApp = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** screen.width é o tamanho real do aparelho, mesmo no modo "Site para computador". */
const celular = () => window.screen.width < 600;

/** O navegador está em "Site para computador": ignora o tamanho do celular e desenha tudo pequeno (980 px de largura). */
const telaDeComputador = () => celular() && document.documentElement.clientWidth >= 900;

export type ComoInstalar = 'botao' | 'iphone' | 'embutido' | 'menu';
function comoInstalar(): ComoInstalar | null {
  if (noApp() || instalou || !celular()) return null;
  if (pedido) return 'botao';
  if (/FBAN|FBAV|Instagram|; wv\)/.test(ua)) return 'embutido';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iphone';
  return 'menu';
}

const KEY = 'aspra-convite-app';
const DIAS = 7;
const dispensado = () => {
  try { return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < DIAS * 86400000; } catch { return false; }
};
export function dispensarConvite() {
  try { localStorage.setItem(KEY, String(Date.now())); } catch { /* sem armazenamento: volta na próxima visita */ }
  avisar();
}

export async function instalarApp() {
  const p = pedido;
  if (!p) return;
  pedido = null; // o navegador aceita usar cada pedido uma vez só
  await p.prompt();
  if ((await p.userChoice).outcome === 'dismissed') dispensarConvite();
  else avisar();
}

export function useInstalar() {
  const ler = () => ({ como: dispensado() ? null : comoInstalar(), pequena: telaDeComputador(), noApp: noApp() });
  const [estado, setEstado] = useState(ler);
  useEffect(() => {
    const fn = () => setEstado(ler());
    fn();
    subs.add(fn);
    window.addEventListener('resize', fn);
    return () => {
      subs.delete(fn);
      window.removeEventListener('resize', fn);
    };
  }, []);
  return estado;
}
