import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { BRASAO } from '../lib/config';
import { miniatura } from '../lib/store';

export function Modal({
  titulo,
  onClose,
  children,
  base,
  largo,
}: {
  titulo: string;
  onClose: () => void;
  children: ReactNode;
  base?: ReactNode;
  largo?: boolean;
}) {
  useEffect(() => {
    const fn = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', fn);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', fn);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={'modal' + (largo ? ' largo' : '')} role="dialog" aria-label={titulo}>
        <div className="modal-topo">
          <h2>{titulo}</h2>
          <button className="icone-btn" onClick={onClose} aria-label="Fechar">
            <X size={20} />
          </button>
        </div>
        <div className="modal-corpo">{children}</div>
        {base && <div className="modal-base">{base}</div>}
      </div>
    </div>
  );
}

let flashSet: ((f: { msg: string; erro?: boolean } | null) => void) | null = null;
export function flash(msg: string, erro = false) {
  flashSet?.({ msg, erro });
}
export function FlashHost() {
  const [f, setF] = useState<{ msg: string; erro?: boolean } | null>(null);
  useEffect(() => {
    flashSet = setF;
    return () => {
      flashSet = null;
    };
  }, []);
  useEffect(() => {
    if (!f) return;
    const t = setTimeout(() => setF(null), 3200);
    return () => clearTimeout(t);
  }, [f]);
  return f ? <div className={'flash' + (f.erro ? ' erro' : '')}>{f.msg}</div> : null;
}

export function Capa({ src, categoria, alt, mini = false }: { src?: string; categoria?: string; alt?: string; mini?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  const url = mini && !falhou ? miniatura(src) : src;
  return (
    <div className="capa">
      {categoria && <span className="tag ouro">{categoria}</span>}
      {src ? (
        <img src={url} alt={alt ?? ''} loading="lazy" decoding="async" onError={() => url !== src && setFalhou(true)} />
      ) : (
        <div className="capa-padrao">
          <img src={BRASAO} alt="" />
        </div>
      )}
    </div>
  );
}

export function Campo({
  label,
  children,
  dica,
  className,
}: {
  label: string;
  children: ReactNode;
  dica?: string;
  className?: string;
}) {
  return (
    <label className={'campo ' + (className ?? '')}>
      {label}
      {children}
      {dica && <small>{dica}</small>}
    </label>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <div className="vazio">{children}</div>;
}

const COR_SITUACAO: Record<string, string> = {
  ativo: 'verde',
  pendente: 'ouro',
  inadimplente: 'vermelho',
  licenciado: 'azul',
  desligado: '',
  falecido: '',
  recebida: 'ouro',
  aprovada: 'verde',
  recusada: 'vermelho',
  rascunho: '',
  enviado: 'azul',
  respondido: 'verde',
};
export function Situacao({ s }: { s: string }) {
  return <span className={'tag ' + (COR_SITUACAO[s] ?? '')}>{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
}
