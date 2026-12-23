import { BRASAO } from '../lib/config';

/** Tela de abertura do app: continua a do celular (fundo branco e brasão) até os dados chegarem.
 *  O mesmo desenho está no index.html, para aparecer antes de o programa carregar. Mudou aqui, mude lá. */
export function Abertura() {
  return (
    <div className="abertura" role="status">
      <img src={BRASAO} alt="" width={112} height={112} />
      <b>ASPRA-MS</b>
      <span className="abertura-barra" aria-hidden="true" />
      <span className="abertura-texto">Abrindo…</span>
      <span className="abertura-demora">
        A internet está lenta. <button type="button" onClick={() => window.location.reload()}>Tentar de novo</button>
      </span>
    </div>
  );
}
