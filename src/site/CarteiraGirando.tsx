import { useEffect, useRef, useState } from 'react';
import { desenharFrente, desenharVerso } from '../lib/cartao';
import type { Associado } from '../lib/types';

/** Carteirinha de exemplo (dados fictícios) que gira mostrando frente e verso. */
const EXEMPLO = { id: 'exemplo', nome: 'Seu Nome Completo Aqui', nascimento: '1990-01-01', numero_carteirinha: '2026000', token_carteirinha: 'exemplo', situacao: 'ativo' } as unknown as Associado;

export function CarteiraGirando() {
  const frente = useRef<HTMLCanvasElement>(null);
  const verso = useRef<HTMLCanvasElement>(null);
  const [virada, setVirada] = useState(false);
  useEffect(() => {
    if (frente.current) desenharFrente(frente.current).catch(() => undefined);
    if (verso.current) desenharVerso(verso.current, EXEMPLO).catch(() => undefined);
  }, []);
  return (
    <div className="carteira-palco">
      <button type="button" className={'carteira-giro' + (virada ? ' virada' : '')} onClick={() => setVirada(!virada)} aria-label="Carteirinha de exemplo: toque para virar">
        <canvas ref={verso} className="carteira-face frente" aria-hidden="true" />
        <canvas ref={frente} className="carteira-face verso" aria-hidden="true" />
      </button>
      <small className="muted">Exemplo ilustrativo · toque para virar</small>
    </div>
  );
}
