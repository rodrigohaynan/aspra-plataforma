import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight } from 'lucide-react';
import { fmtDate } from '../lib/format';
import { href } from '../lib/router';
import type { ItemSino, Sino } from '../lib/sininho';

/** Sininho com o número de avisos; ao tocar, abre a lista. */
export function Sininho({ sino, className = '' }: { sino: Sino; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const [novos, setNovos] = useState<Set<string>>(new Set());
  const ref = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAberto(false); botao.current?.focus(); } };
    document.addEventListener('pointerdown', fora);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', tecla); };
  }, [aberto]);
  const { itens, total } = sino;
  const alternar = () => {
    if (!aberto) { setNovos(new Set(itens.filter(sino.ehNovo).map((i) => i.id))); sino.marcarVistos(); }
    setAberto(!aberto);
  };
  const irPara = (i: ItemSino) => {
    setAberto(false);
    if (i.ancora) document.getElementById(i.ancora)?.scrollIntoView({ block: 'start' });
  };
  const miolo = (i: ItemSino) => (
    <>
      {i.n != null ? <b className="sino-n">{i.n}</b> : <span className={'sino-ponto' + (novos.has(i.id) ? ' novo' : '')} aria-hidden="true" />}
      <span className="sino-texto">
        <b>{i.titulo}{novos.has(i.id) && <span className="so-leitor"> (novo)</span>}</b>
        {i.texto && <span>{i.texto}</span>}
        {i.quando && <small>{fmtDate(i.quando)}</small>}
      </span>
      {(i.link || i.ancora) && <ChevronRight size={16} aria-hidden="true" />}
    </>
  );
  return (
    <div className={'sino ' + className} ref={ref}>
      <button ref={botao} type="button" className="sino-btn" aria-expanded={aberto} aria-label={total ? `Avisos: ${total}` : 'Avisos: nenhum novo'} onClick={alternar}>
        <Bell size={21} aria-hidden="true" />
        {total > 0 && <span className="sino-total" aria-hidden="true">{total > 99 ? '99+' : total}</span>}
      </button>
      {aberto && (
        <div className="sino-lista" role="region" aria-label="Avisos">
          <h2>Avisos</h2>
          {!itens.length && <p className="muted peq-txt">Nenhum aviso no momento.</p>}
          <ul>
            {itens.map((i) => (
              <li key={i.id}>
                {i.link ? <a className="sino-item" href={href(i.link)} onClick={() => irPara(i)}>{miolo(i)}</a>
                  : i.ancora ? <button type="button" className="sino-item" onClick={() => irPara(i)}>{miolo(i)}</button>
                  : <div className="sino-item">{miolo(i)}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
