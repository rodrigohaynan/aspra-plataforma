import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-600.css';
import '@fontsource/montserrat/latin-700.css';
import '@fontsource/montserrat/latin-800.css';
import '@fontsource/montserrat/latin-900.css';
import '@fontsource/inter/latin-700.css'; // dados do cartão de sócio
import '@fontsource/montserrat/latin-800-italic.css';
import './styles.css';
import App from './App';
import { ajustarTelaCelular } from './lib/telaCelular';

ajustarTelaCelular();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && !location.hostname.endsWith('claude.ai')) {
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}
