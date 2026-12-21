import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Versão do build: muda a cada publicação e faz o service worker baixar a versão nova.
const BUILD = Date.now().toString(36);

// Lista de arquivos que o service worker guarda no aparelho ao instalar, para o app inteiro abrir sem internet.
// Fica de fora o leitor de PDF (pesado e só usado com internet, em "Ler ficha").
function precache(): Plugin {
  const extras = ['./', 'index.html', 'manifest.webmanifest', 'brand/brasao-contorno-256.png', 'brand/brasao-contorno-512.png', 'brand/cartao-fundo.jpg', 'brand/icon-192.png', 'fonts/tinos-latin-400-normal.woff2', 'fonts/tinos-latin-700-normal.woff2'];
  return {
    name: 'aspra-precache',
    apply: 'build',
    generateBundle(_, bundle) {
      const arquivos = Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f) && !/pdf/i.test(f));
      this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify({ v: BUILD, arquivos: [...extras, ...arquivos] }) });
    },
  };
}

// base relativa: o mesmo build funciona no domínio próprio, no Netlify ou em subpasta.
export default defineConfig({
  base: './',
  plugins: [react(), precache()],
  define: { __BUILD__: JSON.stringify(BUILD) },
  server: { host: '0.0.0.0' },
  build: {
    rollupOptions: {
      output: {
        manualChunks: { gsap: ['gsap', 'gsap/ScrollTrigger'], xlsx: ['xlsx'], supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom'] },
      },
    },
  },
});
