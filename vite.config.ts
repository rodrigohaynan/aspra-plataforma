import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: o mesmo build funciona no domínio próprio, no Netlify ou em subpasta.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: '0.0.0.0' },
  build: {
    rollupOptions: {
      output: {
        manualChunks: { gsap: ['gsap', 'gsap/ScrollTrigger'], xlsx: ['xlsx'], supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom'] },
      },
    },
  },
});
