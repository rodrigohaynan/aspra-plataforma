import { useState } from 'react';
import { ArrowRight, UserRound } from 'lucide-react';
import { ADVOGADOS_NO_SITE, ordenarAdvogados, type Advogado } from '../lib/atendimento';
import { href } from '../lib/router';
import { miniatura, useTable } from '../lib/store';

/** Seção da página inicial com as fotos cadastradas em "Time jurídico no site". Sem ninguém com foto, a seção não aparece. */
export function EquipeJuridica() {
  const { rows } = useTable<Advogado>('advogados');
  const equipe = ordenarAdvogados(rows.filter((a) => a.ativo && a.foto)).slice(0, ADVOGADOS_NO_SITE);
  if (!equipe.length) return null;
  return (
    <section className="secao" aria-labelledby="equipe-juridica-titulo">
      <div className="cont">
        <div className="secao-titulo">
          <div>
            <div className="kicker">Diretoria Jurídica</div>
            <h2 id="equipe-juridica-titulo">Quem cuida da sua defesa</h2>
          </div>
          <a className="btn" href={href('/associado?ir=juridico')} aria-label="Pedir atendimento jurídico">
            <span className="botao-largo">Pedir atendimento</span><span className="botao-curto">Pedir ajuda</span> <ArrowRight size={16} />
          </a>
        </div>
        <ul className={'equipe-juridica n' + equipe.length}>
          {equipe.map((a) => (
            <li key={a.id}>
              <FotoAdvogado src={miniatura(a.foto ?? undefined)} nome={a.nome} />
              <div><h3>{a.nome}</h3>{a.area && <p>{a.area}</p>}{a.oab && <p>{a.oab}</p>}</div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FotoAdvogado({ src, nome = '' }: { src?: string; nome?: string }) {
  const [falhou, setFalhou] = useState('');
  return src && falhou !== src ? <img className="adv-foto" src={src} alt={nome} loading="lazy" decoding="async" onError={() => setFalhou(src)} /> : <span className="adv-foto vazia"><UserRound aria-hidden="true" /></span>;
}
