import { useState, type MouseEvent } from 'react';
import { ArrowRight, UserRound } from 'lucide-react';
import { Modal } from '../components/ui';
import { ADVOGADOS_NO_SITE, ordenarAdvogados, type Advogado } from '../lib/atendimento';
import { href } from '../lib/router';
import { miniatura, useTable } from '../lib/store';

const PEDIDO = '/associado?ir=juridico';

/**
 * "Assessoria jurídica" no site público: o toque mostra a equipe cadastrada em "Time jurídico no site"
 * e, dali, a pessoa segue para o pedido na Área do Associado (com login). Sem ninguém com foto, o link vai direto ao pedido.
 */
export function useEquipeJuridica() {
  const { rows } = useTable<Advogado>('advogados');
  const [aberta, setAberta] = useState(false);
  const equipe = ordenarAdvogados(rows.filter((a) => a.ativo && a.foto)).slice(0, ADVOGADOS_NO_SITE);
  const link = {
    href: href(PEDIDO),
    onClick: (e: MouseEvent) => { if (equipe.length && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); setAberta(true); } },
  };
  const janela = aberta && (
    <Modal titulo="Diretoria Jurídica" onClose={() => setAberta(false)} base={<>
      <button type="button" className="btn" onClick={() => setAberta(false)}>Voltar</button>
      <a className="btn primario" href={href(PEDIDO)}>Pedir atendimento <ArrowRight size={16} /></a></>}>
      <p className="equipe-juridica-intro">Conheça quem cuida da sua defesa disciplinar, criminal e administrativa.</p>
      <ul className={'equipe-juridica n' + equipe.length}>
        {equipe.map((a) => (
          <li key={a.id}>
            <FotoAdvogado src={miniatura(a.foto ?? undefined)} nome={a.nome} />
            <div><h3>{a.nome}</h3>{a.area && <p>{a.area}</p>}{a.oab && <p>{a.oab}</p>}</div>
          </li>
        ))}
      </ul>
      <p className="muted peq-txt equipe-juridica-nota">O pedido é feito na Área do Associado, com o seu login. Ainda não é associado? <a href={href('/filiacao')}>Associe-se</a>.</p>
    </Modal>
  );
  return { link, janela };
}

export function FotoAdvogado({ src, nome = '' }: { src?: string; nome?: string }) {
  const [falhou, setFalhou] = useState('');
  return src && falhou !== src ? <img className="adv-foto" src={src} alt={nome} loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <span className="adv-foto vazia"><UserRound aria-hidden="true" /></span>;
}
