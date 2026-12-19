// "Ver como": o administrador vê o painel exatamente como outro usuário da equipe (dados reais),
// em modo somente leitura. Fica só nesta aba (sessionStorage).
import { useSyncExternalStore } from 'react';

const CHAVE = 'aspra-ver-como';
const ouvintes = new Set<() => void>();
let atual: string | null = (() => { try { return sessionStorage.getItem(CHAVE); } catch { return null; } })();

export const MSG_VER_COMO = 'Modo "Ver como": somente leitura. Saia da visualização para alterar.';
export const verComoAtivo = () => !!atual;
export const verComoId = () => atual;
export function definirVerComo(id: string | null) {
  atual = id;
  try { if (id) sessionStorage.setItem(CHAVE, id); else sessionStorage.removeItem(CHAVE); } catch { /* aba anônima */ }
  ouvintes.forEach((f) => f());
}
export const useVerComo = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => ouvintes.delete(f); }, () => atual);
/** Interrompe qualquer gravação enquanto o administrador está vendo como outro usuário. */
export function bloquearSeVerComo() {
  if (atual) throw new Error(MSG_VER_COMO);
}
