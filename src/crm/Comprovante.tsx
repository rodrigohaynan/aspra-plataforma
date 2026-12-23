import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { flash } from '../components/ui';
import { errMsg } from '../lib/format';
import { linkComprovante } from '../lib/store';

/** Abre a nota, o recibo ou o orçamento por um link temporário. */
export function VerComprovante({ arquivo }: { arquivo: string }) {
  const [busy, setBusy] = useState(false);
  const abrir = async () => {
    // a janela abre no toque, antes da resposta do servidor, para o navegador do celular não bloquear
    const w = window.open('', '_blank');
    setBusy(true);
    try {
      const url = await linkComprovante(arquivo);
      if (!w) flash('Libere a abertura de janelas para ver o arquivo.', true);
      else if (url.startsWith('data:')) w.location.href = URL.createObjectURL(await (await fetch(url)).blob());
      else w.location.href = url;
    } catch (e) { w?.close(); flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return <button type="button" className="btn peq" disabled={busy} onClick={abrir}><Paperclip size={14} /> Ver anexo</button>;
}
