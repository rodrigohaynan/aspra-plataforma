import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { avisarCelulares, desligarAvisos, estadoAvisos, ligarAvisos, type EstadoAvisos } from '../lib/avisosCelular';
import { errMsg } from '../lib/format';
import { flash } from './ui';

/** Liga ou desliga os avisos de parcerias e eventos neste aparelho. */
export function LigarAvisos() {
  const [e, setE] = useState<EstadoAvisos | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { estadoAvisos().then(setE).catch(() => setE('sem_suporte')); }, []);
  if (!e || e === 'sem_suporte') return null;
  const mudar = async () => {
    if (busy) return;
    setBusy(true);
    try { await (e === 'ligado' ? desligarAvisos() : ligarAvisos()); flash(e === 'ligado' ? 'Avisos desligados neste aparelho.' : 'Pronto! Você vai receber os avisos neste aparelho.'); }
    catch (er) { flash(errMsg(er), true); }
    finally { setE(await estadoAvisos().catch(() => 'sem_suporte' as const)); setBusy(false); }
  };
  return (
    <div className="ligar-avisos">
      {e === 'instalar' ? <p className="muted peq-txt">Para receber avisos no iPhone, abra este site no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois ligue os avisos por aqui, dentro do aplicativo.</p>
        : e === 'bloqueado' ? <p className="muted peq-txt">Os avisos estão bloqueados neste aparelho. Libere as notificações da ASPRA-MS nas configurações do navegador.</p>
        : <button type="button" className="btn peq" disabled={busy} onClick={mudar}><BellRing size={14} /> {busy ? 'Aguarde…' : e === 'ligado' ? 'Desligar avisos no celular' : 'Receber avisos no celular'}</button>}
    </div>
  );
}

/** Botão do painel: avisa os aparelhos ligados sobre uma parceria ou evento já salvo. */
export function BotaoAvisar({ tipo, id, nome }: { tipo: 'parceiro' | 'evento'; id: string; nome: string }) {
  const [busy, setBusy] = useState(false);
  const enviar = async () => {
    if (busy || !confirm(`Enviar agora um aviso no celular sobre "${nome}"? Vai para todos que ligaram os avisos e não dá para desfazer.`)) return;
    setBusy(true);
    try { const n = await avisarCelulares(tipo, id); flash(n ? `Aviso enviado a ${n} aparelho(s).` : 'Nenhum aparelho com avisos ligados ainda.'); }
    catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return <button type="button" className="btn" disabled={busy} onClick={enviar}><BellRing size={15} /> {busy ? 'Enviando…' : 'Avisar no celular'}</button>;
}
