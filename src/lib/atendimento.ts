// Regras e gravações das telas de atendimento: mensalidades, jurídico, sugestões,
// Fale conosco e aprovação de notícias. No sistema real quem decide é o servidor
// (supabase/migrations/20261222110000); aqui há só a versão da demonstração.
import { nowIso, todayIso } from './format';
import { atualizar, DEMO, emit, save, supabase } from './store';
import type { Associado, ContatoHistorico, ContatoSite, FormaPagamento, Noticia, UsuarioEquipe } from './types';

const tem = (u: UsuarioEquipe, s: UsuarioEquipe['setor']) => u.setor === s || !!u.setores_adicionais?.includes(s);

/* ---------- mensalidades ---------- */
export interface Mensalidade {
  id: string;
  associado_id: string;
  competencia: string;
  valor: number;
  situacao: 'em_aberto' | 'paga' | 'isenta';
  forma: FormaPagamento;
  vencimento?: string | null;
  pago_em?: string | null;
  boleto?: string | null;
  registrado_por?: string | null;
  criado_em: string;
}
export interface PagamentoConfig { id: number; pix_chave: string; pix_titular: string; instrucao: string; atualizado_em?: string | null; atualizado_por?: string | null }
export const FORMA_MENSALIDADE: Record<FormaPagamento, string> = { econsig: 'Desconto em folha', pix: 'Pix', boleto: 'Boleto' };
export function situacaoMensalidade(m: Mensalidade): [string, string] {
  if (m.situacao === 'paga') return ['Paga', 'verde'];
  if (m.situacao === 'isenta') return ['Isenta', 'azul'];
  return m.vencimento && m.vencimento < todayIso() ? ['Vencida', 'vermelho'] : ['Em aberto', 'ouro'];
}
export const nomeMes = (competencia: string) => {
  const t = new Date(competencia.slice(0, 7) + '-01T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return t[0].toUpperCase() + t.slice(1);
};
/** Baixa de uma vez as mensalidades em folha que ainda estão em aberto no mês. */
export async function baixarFolha(competencia: string, pagoEm: string, abertas: Mensalidade[]) {
  if (DEMO) { for (const m of abertas) await atualizar('mensalidades', m.id, { situacao: 'paga', pago_em: pagoEm }); return; }
  const { error } = await supabase!.from('mensalidades').update({ situacao: 'paga', pago_em: pagoEm }).eq('competencia', competencia).eq('forma', 'econsig').eq('situacao', 'em_aberto');
  if (error) throw error;
  emit('mensalidades');
}

/* ---------- jurídico do associado ---------- */
export interface PedidoJuridico {
  id: string;
  associado_id: string;
  assunto: string;
  descricao: string;
  preferencia: string;
  status: 'solicitado' | 'agendado' | 'realizado' | 'cancelado';
  agendado_para?: string | null;
  atendente?: string | null;
  resposta?: string | null;
  respondido_por?: string | null;
  criado_em: string;
}
export const STATUS_JURIDICO: Record<PedidoJuridico['status'], [string, string]> = {
  solicitado: ['Aguardando o Jurídico', 'ouro'],
  agendado: ['Agendado', 'azul'],
  realizado: ['Atendido', 'verde'],
  cancelado: ['Cancelado', ''],
};
/** Só o setor Jurídico (e o administrador) lê os pedidos dos associados. */
export const atendeJuridico = (u: UsuarioEquipe) => u.admin || tem(u, 'juridico');

/** Time jurídico no carrossel da página inicial: dados de divulgação, cadastrados no painel. */
export interface Advogado { id: string; nome: string; oab: string; area: string; foto?: string | null; ordem: number; ativo: boolean; criado_em: string }
export const ADVOGADOS_NO_SITE = 4;
export const editaAdvogados = (u: UsuarioEquipe) => atendeJuridico(u) || tem(u, 'comunicacao');
export const ordenarAdvogados = (l: Advogado[]) => [...l].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
/** O envio do associado não pode ser um upsert: ele não tem permissão de alterar. */
export async function enviarDoAssociado(t: 'juridico_pedidos' | 'sugestoes', a: Associado, dados: Record<string, unknown>) {
  if (DEMO) { await save(t, { ...dados, associado_id: a.id, ...(t === 'juridico_pedidos' ? { status: 'solicitado' } : { lida: false }), criado_em: nowIso() }); return; }
  const { error } = await supabase!.from(t).insert({ ...dados, associado_id: a.id });
  if (error) throw error;
  emit(t);
}
export async function cancelarPedido(id: string) {
  if (DEMO) return atualizar('juridico_pedidos', id, { status: 'cancelado' });
  const { error } = await supabase!.rpc('cancelar_pedido_juridico', { p_id: id });
  if (error) throw error;
  emit('juridico_pedidos');
}

/* ---------- sugestões e elogios ---------- */
export interface Sugestao {
  id: string;
  associado_id: string;
  tipo: 'sugestao' | 'elogio';
  texto: string;
  resposta?: string | null;
  respondido_por?: string | null;
  respondido_em?: string | null;
  lida: boolean;
  criado_em: string;
}
export const veSugestoes = (u: UsuarioEquipe) => u.admin || ['presidencia', 'vice', 'secretaria'].includes(u.setor);

/* ---------- Fale conosco ---------- */
export const situacaoContato = (c: ContatoSite) => c.situacao ?? (c.lida ? 'respondida' : 'nova');
export async function moverContato(c: ContatoSite, acao: ContatoHistorico['acao'], quem: string, texto = '', para?: { id: string; nome: string }) {
  if (DEMO) {
    const campos = acao === 'encaminhou' ? { situacao: 'encaminhada', encaminhada_para: para!.id, encaminhada_nome: para!.nome, lida: true }
      : acao === 'respondeu' ? { situacao: 'respondida', lida: true }
      : acao === 'reabriu' ? { situacao: c.encaminhada_para ? 'encaminhada' : 'nova', lida: !!c.encaminhada_para } : null;
    if (campos) await atualizar('contatos_site', c.id, campos);
    await save('contatos_historico', { contato_id: c.id, acao, texto: acao === 'encaminhou' ? 'Para ' + para!.nome + (texto ? ': ' + texto : '') : texto, quem, criado_em: nowIso() });
    return;
  }
  const { error } = await supabase!.rpc('contato_mover', { p_id: c.id, p_acao: acao, p_texto: texto, p_para: para?.id ?? null });
  if (error) throw error;
  emit('contatos_site');
  emit('contatos_historico');
}

/* ---------- notícias: aprovação do Presidente e da Comunicação ---------- */
export type PapelNoticia = 'presidente' | 'comunicacao';
export const CONTEUDO_NOTICIA = ['titulo', 'resumo', 'corpo', 'imagem', 'categoria', 'slug'] as const;
/** Aqui o administrador não passa por cima: vale o setor da pessoa. */
export function podeAprovarNoticia(u: UsuarioEquipe, n: Noticia, papel: PapelNoticia) {
  if (n.publicada || !n.enviada_aprovacao || n[`aprov_${papel}_id`]) return false;
  const outro = papel === 'presidente' ? n.aprov_comunicacao_id : n.aprov_presidente_id;
  return tem(u, papel === 'presidente' ? 'presidencia' : 'comunicacao') && outro !== u.id;
}
export async function aprovarNoticia(n: Noticia, u: UsuarioEquipe, papel: PapelNoticia) {
  if (!DEMO) return atualizar('noticias', n.id, { [`aprov_${papel}_id`]: u.id });
  const outro = papel === 'presidente' ? n.aprov_comunicacao_id : n.aprov_presidente_id;
  await atualizar('noticias', n.id, { [`aprov_${papel}_id`]: u.id, [`aprov_${papel}_por`]: u.nome, [`aprov_${papel}_em`]: nowIso(), publicada: !!outro });
}
const SEM_APROVACAO = { publicada: false, aprov_presidente_id: null, aprov_presidente_por: null, aprov_presidente_em: null, aprov_comunicacao_id: null, aprov_comunicacao_por: null, aprov_comunicacao_em: null };
export const mudouNoticia = (antes: Partial<Noticia>, depois: Partial<Noticia>) => CONTEUDO_NOTICIA.some((k) => (antes[k] ?? '') !== (depois[k] ?? ''));
export async function salvarNoticia(antes: Partial<Noticia>, dados: Partial<Noticia>, enviar: boolean, u: UsuarioEquipe) {
  // só vão os campos editáveis: aprovações e publicação são do servidor
  const campos = { titulo: dados.titulo, slug: dados.slug, categoria: dados.categoria, resumo: dados.resumo, corpo: dados.corpo ?? '', imagem: dados.imagem ?? null, destaque: !!dados.destaque, publicada_em: dados.publicada_em, autor: dados.autor, enviada_aprovacao: enviar };
  if (!antes.id) { await save('noticias', { ...campos, publicada: false }, u.nome); return; }
  await atualizar('noticias', antes.id, { ...campos, ...(DEMO && mudouNoticia(antes, dados) ? SEM_APROVACAO : {}) });
}
export const noticiasParaAprovar = (u: UsuarioEquipe, ns: Noticia[]) => ns.filter((n) => podeAprovarNoticia(u, n, 'presidente') || podeAprovarNoticia(u, n, 'comunicacao'));
