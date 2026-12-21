import { WifiOff } from 'lucide-react';
import { useOffline } from '../lib/offline';

const quando = (em: number) => {
  const d = new Date(em);
  const hoje = new Date().toDateString() === d.toDateString();
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return hoje ? `hoje às ${hora}` : `em ${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${hora}`;
};

/** Faixa discreta quando o aparelho está sem internet ou as telas mostram a cópia salva. */
export function AvisoOffline() {
  const { online, copiaEm } = useOffline();
  if (online && copiaEm === null) return null;
  return (
    <div className="aviso-offline" role="status">
      <WifiOff size={16} aria-hidden />
      <span>
        {online ? 'Sem conexão com o servidor.' : 'Sem internet.'}{' '}
        {copiaEm !== null ? `Mostrando os dados salvos neste aparelho ${quando(copiaEm)}.` : 'Você pode consultar o que já foi aberto neste aparelho.'}{' '}
        Para salvar alterações, conecte-se.
      </span>
    </div>
  );
}
