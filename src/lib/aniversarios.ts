import { podeVer } from './auth';
import type { UsuarioEquipe } from './types';

const tem = (u: UsuarioEquipe, s: UsuarioEquipe['setor']) => u.setor === s || !!u.setores_adicionais?.includes(s);
/** Comunicação define a arte e o texto de aniversário. */
export const editaArteAniversario = (u: UsuarioEquipe) => u.admin || tem(u, 'comunicacao');
/** Quem abre a tela de aniversários (Secretaria envia; Comunicação edita o layout). */
export const veAniversarios = (u: UsuarioEquipe) => editaArteAniversario(u) || podeVer(u, 'mensagens');
