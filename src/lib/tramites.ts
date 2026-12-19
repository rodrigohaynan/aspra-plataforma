import { save } from './store';
import type { UsuarioEquipe } from './types';

export type TipoTramite = 'inclusao' | 'desfiliacao';
export type EtapaTramite = 'juridico' | 'presidente' | 'financeiro' | 'concluido' | 'cancelado';
export interface Tramite {
  id: string;
  tipo: TipoTramite;
  associado_id: string;
  associado_nome: string;
  etapa: EtapaTramite;
  dados: { data?: string; motivo?: string; ficha?: string | null; obs?: string };
  juridico_parecer?: 'sem_demandas' | 'com_demandas' | null;
  juridico_obs?: string | null; juridico_por?: string | null; juridico_em?: string | null;
  presidente_por?: string | null; presidente_em?: string | null; presidente_obs?: string | null;
  financeiro_por?: string | null; financeiro_em?: string | null; financeiro_obs?: string | null;
  indicado_por?: string | null; bonificacao_valor?: number | null; bonificacao_paga_em?: string | null; bonificacao_por?: string | null;
  cancelado_por?: string | null; cancelado_em?: string | null; motivo_cancelamento?: string | null;
  criado_por?: string | null;
  criado_em: string;
}

const tem = (u: UsuarioEquipe, s: UsuarioEquipe['setor']) => u.setor === s || !!u.setores_adicionais?.includes(s);
export const ehPresidente = (u: UsuarioEquipe) => u.admin || tem(u, 'presidencia');
export const ehJuridico = (u: UsuarioEquipe) => u.admin || tem(u, 'juridico');
export const ehFinanceiro = (u: UsuarioEquipe) => u.admin || tem(u, 'financeiro');
export const ehSecretaria = (u: UsuarioEquipe) => u.admin || tem(u, 'secretaria');
/** Quem registra a bonificação de indicação. */
export const pagaBonificacao = (u: UsuarioEquipe) => u.admin || tem(u, 'financeiro');
export const veTramites = (u: UsuarioEquipe) => ehSecretaria(u) || ehPresidente(u) || ehJuridico(u) || ehFinanceiro(u);

/** O que falta este usuário fazer no trâmite (null = nada). */
export function minhaVez(t: Tramite, u: UsuarioEquipe): 'juridico' | 'presidente' | 'financeiro' | null {
  if (t.etapa === 'concluido' || t.etapa === 'cancelado') return null;
  if (t.tipo === 'desfiliacao' && t.etapa === 'juridico') return ehJuridico(u) ? 'juridico' : null;
  if (!t.presidente_em && ehPresidente(u)) return 'presidente';
  if (!t.financeiro_em && ehFinanceiro(u) && (t.tipo === 'inclusao' || t.presidente_em)) return 'financeiro';
  return null;
}

/** Abre o trâmite. O banco define a etapa inicial: inclusão vai ao Presidente e ao Financeiro; desfiliação começa no Jurídico. */
export async function abrirTramite(tipo: TipoTramite, associado: { id: string; nome: string; indicado_por?: string | null }, quem: string, dados: Tramite['dados'] = {}) {
  return save<Partial<Tramite>>('tramites', { tipo, associado_id: associado.id, associado_nome: associado.nome, indicado_por: associado.indicado_por || null, etapa: tipo === 'desfiliacao' ? 'juridico' : 'presidente', dados, criado_por: quem }, quem);
}
