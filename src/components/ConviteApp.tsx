import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { dispensarConvite, instalarApp, useInstalar, type ComoInstalar } from '../lib/instalar';

const PASSOS: Record<Exclude<ComoInstalar, 'botao'>, string> = {
  menu: 'No Chrome, toque nos três pontinhos (⋮) e em "Instalar app" ou "Adicionar à tela inicial". Se já instalou, abra pelo ícone da ASPRA-MS no celular.',
  iphone: 'No Safari, toque em Compartilhar e em "Adicionar à Tela de Início".',
  embutido: 'Abra este site no Chrome (Android) ou no Safari (iPhone) e toque em Instalar.',
};

/** Convite para instalar o app e aviso quando o navegador está em "Site para computador". Só no celular. */
export function ConviteApp() {
  const { como, pequena, noApp } = useInstalar();
  const [passos, setPassos] = useState(false);
  if (pequena)
    return (
      <div className="tela-pequena" role="alert">
        <b>A tela está pequena?</b>
        <p>
          O navegador está no modo "Site para computador".{' '}
          {noApp ? 'Abra o site da ASPRA-MS no navegador' : 'Aqui no navegador'}, toque nos três pontinhos (⋮) e desmarque <b>Site para computador</b>.
          {noApp && ' Depois feche o app e abra de novo.'}
        </p>
      </div>
    );
  if (!como) return null;
  return (
    <aside className="convite-app" aria-label="Instalar o aplicativo">
      <img src="/brand/icon-192.png" alt="" width={44} height={44} />
      <div>
        <b>Baixe o app da ASPRA</b>
        <small>Carteirinha e avisos no seu celular, de graça.</small>
      </div>
      {como === 'botao'
        ? <button type="button" className="btn peq primario" onClick={() => instalarApp().catch(() => undefined)}><Download size={14} /> Instalar</button>
        : <button type="button" className="btn peq primario" aria-expanded={passos} onClick={() => setPassos(!passos)}>Como instalar</button>}
      <button type="button" className="convite-fechar" aria-label="Agora não" onClick={dispensarConvite}><X size={18} /></button>
      {passos && como !== 'botao' && <p>{PASSOS[como]}</p>}
    </aside>
  );
}
