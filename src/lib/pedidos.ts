// Pedidos dos diretores ao Financeiro, sugestões à Comunicação e cautelas do FASS.
// Quem decide no sistema real é o servidor (supabase/migrations/20261223090000).
import { nowIso, todayIso } from './format';
import type { Despesa } from './financas';
import { DEMO, inserirVarios, list, save, supabase } from './store';
import type { Associado, SetorId, UsuarioEquipe } from './types';

const SETORES_DIRETOR: SetorId[] = ['presidencia', 'vice', 'financeiro', 'administrativo', 'juridico', 'eventos', 'mulheres', 'comunicacao', 'fass'];
const tem = (u: UsuarioEquipe, s: SetorId) => u.admin || u.setor === s || !!u.setores_adicionais?.includes(s);
/** Conselhos, coordenadorias e secretaria não fazem pedido por aqui. */
export const eDiretor = (u: UsuarioEquipe) => u.admin || SETORES_DIRETOR.some((s) => tem(u, s));

/* ---------- pedidos de despesa e reembolso ---------- */
/** Inclusão simples (sem upsert): o diretor só tem permissão de criar e corrigir o que é dele. */
export const enviarPedido = (u: UsuarioEquipe, dados: Partial<Despesa>) =>
  inserirVarios('despesas', [{ ...dados, status: 'aguardando', solicitante_id: u.id, setor_solicitante: u.setor, solicitado_por: u.nome, solicitado_em: nowIso() }], u.nome);

export interface ProdutoLancado { descricao: string; categoria: string }
/** Produtos já comprados pela associação: só nome e categoria. */
export async function produtosJaLancados(): Promise<ProdutoLancado[]> {
  if (DEMO) {
    const m = new Map<string, ProdutoLancado>();
    for (const d of await list<Despesa>('despesas')) if (d.tipo === 'compra' && ['aprovada', 'paga'].includes(d.status)) m.set(d.descricao.trim().toLowerCase(), { descricao: d.descricao, categoria: d.categoria });
    return [...m.values()];
  }
  const { data, error } = await supabase!.rpc('produtos_ja_lancados');
  if (error) throw error;
  return (data ?? []) as ProdutoLancado[];
}

/* ---------- sugestões para notícias e mídias ---------- */
export interface SugestaoMidia {
  id: string;
  autor_id: string;
  autor_nome: string;
  tipo: 'noticia' | 'midia' | 'alteracao';
  titulo: string;
  texto: string;
  link: string;
  imagem?: string | null;
  status: 'nova' | 'producao' | 'atendida' | 'recusada';
  resposta?: string | null;
  respondido_por?: string | null;
  respondido_em?: string | null;
  criado_em: string;
}
export const TIPO_SUGESTAO: Record<SugestaoMidia['tipo'], string> = { noticia: 'Notícia para o site', midia: 'Post, vídeo ou arte', alteracao: 'Alteração em algo publicado' };
export const STATUS_SUGESTAO: Record<SugestaoMidia['status'], [string, string]> = { nova: ['Nova', 'ouro'], producao: ['Em produção', 'azul'], atendida: ['Atendida', 'verde'], recusada: ['Não aproveitada', 'vermelho'] };
export const cuidaSugestoesMidia = (u: UsuarioEquipe) => tem(u, 'comunicacao') || tem(u, 'presidencia') || tem(u, 'secretaria');
export const enviarSugestaoMidia = (u: UsuarioEquipe, dados: Partial<SugestaoMidia>) =>
  inserirVarios('sugestoes_midia', [{ ...dados, status: 'nova', autor_id: u.id, autor_nome: u.nome }], u.nome);

/* ---------- FASS: materiais e cautelas ---------- */
export interface MaterialFass { id: string; nome: string; codigo: string; quantidade: number; observacao: string; ativo: boolean; criado_em: string }
export interface Cautela {
  id: string;
  material_id: string;
  quantidade: number;
  associado_id: string;
  associado_nome: string;
  telefone: string;
  retirado_por: string;
  retirado_em: string;
  devolver_ate: string;
  observacao: string;
  entregue_por?: string | null;
  devolvido_em?: string | null;
  devolucao_estado?: 'bom' | 'avariado' | 'perdido' | null;
  devolucao_obs: string;
  recebido_por?: string | null;
  criado_em: string;
}
export const ESTADO_DEVOLUCAO = { bom: 'Bom estado', avariado: 'Com avaria', perdido: 'Não devolvido (perda)' } as const;
export const cuidaFass = (u: UsuarioEquipe) => tem(u, 'fass');
export const cautelaVencida = (c: Cautela) => !c.devolvido_em && c.devolver_ate < todayIso();
export const unidadesFora = (material: string, cs: Cautela[]) => cs.filter((c) => c.material_id === material && !c.devolvido_em).reduce((s, c) => s + c.quantidade, 0);

export type AssociadoFass = Pick<Associado, 'id' | 'nome' | 'graduacao' | 'unidade' | 'matricula' | 'telefone'>;
/** Busca pelo nome ou matrícula; o servidor não devolve CPF, endereço nem nascimento. */
export async function buscarAssociadoFass(termo: string): Promise<AssociadoFass[]> {
  const t = termo.trim();
  if (t.length < 3) return [];
  if (DEMO) return (await list<Associado>('associados')).filter((a) => !['desligado', 'falecido'].includes(a.situacao) && (a.nome.toLowerCase().includes(t.toLowerCase()) || a.matricula === t)).slice(0, 10);
  const { data, error } = await supabase!.rpc('fass_buscar_associado', { p_termo: t });
  if (error) throw error;
  return (data ?? []) as AssociadoFass[];
}
export async function registrarCautela(u: UsuarioEquipe, a: AssociadoFass, dados: Partial<Cautela>, livres: number) {
  if (DEMO) {
    if ((dados.quantidade ?? 1) > livres) throw new Error(`Só há ${livres} unidade(s) disponível(is) deste material.`);
    await save('fass_cautelas', { ...dados, associado_id: a.id, associado_nome: a.nome, entregue_por: u.nome, devolucao_obs: '', criado_em: nowIso() }, u.nome);
    return;
  }
  await inserirVarios('fass_cautelas', [{ ...dados, associado_id: a.id }]);
}
