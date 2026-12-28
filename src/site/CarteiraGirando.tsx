import { useState } from 'react';

/** Carteirinha de exemplo que gira mostrando frente e verso. Imagens do modelo enviado pela diretoria, sem dados de nenhum associado. */
export function CarteiraGirando() {
  const [virada, setVirada] = useState(false);
  return (
    <div className="carteira-palco">
      <button type="button" className={'carteira-giro' + (virada ? ' virada' : '')} onClick={() => setVirada(!virada)} aria-label="Carteirinha de exemplo: toque para virar">
        <img src="/brand/carteirinha-verde-exemplo-verso.webp" width={1200} height={757} className="carteira-face frente" alt="" loading="lazy" decoding="async" />
        <img src="/brand/carteirinha-verde-exemplo-frente.webp" width={1200} height={757} className="carteira-face verso" alt="" loading="lazy" decoding="async" />
      </button>
      <small className="muted">Exemplo ilustrativo · toque para virar</small>
    </div>
  );
}
