import { useState } from 'react';
import { Copy, KeyRound, MessageCircle } from 'lucide-react';
import { flash } from '../components/ui';
import { gerarCodigoAcesso } from '../lib/auth';
import { SITE_URL } from '../lib/config';
import { errMsg, waLink } from '../lib/format';

/** Botão que gera o código individual de acesso e ajuda a enviar. O código não fica salvo em lugar nenhum da tela. */
export function CodigoAcesso({ alvo, nome, telefone }: { alvo: { usuario_equipe_id: string } | { associado_id: string }; nome: string; telefone?: string }) {
  const [codigo, setCodigo] = useState('');
  const [busy, setBusy] = useState(false);
  const texto = `Olá, ${nome.split(' ')[0]}! Seu código de acesso à ASPRA-MS é ${codigo}. Entre em ${SITE_URL}/#/associado, toque em "Primeiro acesso ou nova senha" e crie a sua senha. O código vale 7 dias, serve uma vez e é só seu: não passe para ninguém.`;
  const gerar = async () => {
    if (busy || !confirm(`Gerar um código de acesso para ${nome}? Um código anterior deixa de valer.`)) return;
    setBusy(true);
    try { setCodigo(await gerarCodigoAcesso(alvo)); } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  if (!codigo) return <button type="button" className="btn peq" style={{ justifySelf: 'start' }} disabled={busy} onClick={gerar}><KeyRound size={14} /> {busy ? 'Gerando…' : 'Gerar código de acesso'}</button>;
  return (
    <span className="grade" style={{ gap: 6 }}>
      <b style={{ fontSize: 20, letterSpacing: 3 }}>{codigo}</b>
      <span className="linha" style={{ gap: 6 }}>
        <button type="button" className="btn peq" onClick={() => navigator.clipboard.writeText(texto).then(() => flash('Mensagem copiada.'), () => flash('Não foi possível copiar.', true))}><Copy size={14} /> Copiar mensagem</button>
        {telefone && <a className="btn peq" href={waLink(telefone, texto)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Enviar no WhatsApp</a>}
      </span>
      <small className="muted">Aparece só agora. Vale 7 dias e uma única vez.</small>
    </span>
  );
}
