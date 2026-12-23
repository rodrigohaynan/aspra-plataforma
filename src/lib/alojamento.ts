// Reservas do alojamento: quem decide no sistema real é o servidor (supabase/migrations/20261225090000).
// Aqui a mesma regra serve ao mapa de ocupação e à simulação.
import { nowIso, todayIso } from './format';
import { atualizar, DEMO, emit, inserirVarios, list, save, supabase } from './store';
import type { Associado, UsuarioEquipe } from './types';

export interface AlojConfig {
  id: number;
  aberto: boolean;
  /** quarto = reserva o quarto inteiro; vaga = divide o quarto e paga por pessoa. */
  modo?: 'quarto' | 'vaga' | null;
  aceita_acompanhante: boolean;
  max_diarias?: number | null;
  antecedencia_dias?: number | null;
  hora_entrada?: string | null;
  hora_saida?: string | null;
  regras: string;
}
/** valor_diaria vazio = ainda não definido pela diretoria; zero = sem custo. */
export interface Quarto { id: string; nome: string; descricao: string; vagas: number; valor_diaria?: number | null; ativo: boolean; criado_em: string }
export interface Bloqueio { id: string; quarto_id?: string | null; inicio: string; fim: string; motivo: string; criado_em: string }
export interface Reserva {
  id: string;
  quarto_id: string;
  quarto_nome: string;
  associado_id?: string | null;
  hospede: string;
  telefone: string;
  entrada: string;
  saida: string;
  pessoas: number;
  acompanhantes: string;
  observacao: string;
  valor_total?: number | null;
  status: 'solicitada' | 'confirmada' | 'hospedada' | 'concluida' | 'recusada' | 'cancelada';
  resposta?: string | null;
  respondido_por?: string | null;
  criado_em: string;
}
export type OpcaoQuarto = Pick<Quarto, 'id' | 'nome' | 'descricao' | 'vagas' | 'valor_diaria'> & { livres: number };

export const STATUS_RESERVA: Record<Reserva['status'], [string, string]> = {
  solicitada: ['Aguardando resposta', 'ouro'],
  confirmada: ['Confirmada', 'verde'],
  hospedada: ['Hospedado', 'azul'],
  concluida: ['Encerrada', ''],
  recusada: ['Não aprovada', 'vermelho'],
  cancelada: ['Cancelada', ''],
};
export const cuidaAlojamento = (u: UsuarioEquipe) => u.admin || (['administrativo', 'secretaria'] as const).some((s) => u.setor === s || !!u.setores_adicionais?.includes(s));
export const ocupa = (r: Reserva) => r.status === 'confirmada' || r.status === 'hospedada';

export const somaDias = (iso: string, n: number) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
export const diarias = (entrada: string, saida: string) => (entrada && saida ? Math.round((Date.parse(saida + 'T12:00:00Z') - Date.parse(entrada + 'T12:00:00Z')) / 86400000) : 0);
export const valorReserva = (diaria: number | null | undefined, n: number, pessoas: number, modo: AlojConfig['modo']) =>
  diaria === null || diaria === undefined ? null : Number(diaria) * n * (modo === 'vaga' ? pessoas : 1);

export const fechadoEm = (quarto: string, dia: string, bs: Bloqueio[]) => bs.find((b) => (!b.quarto_id || b.quarto_id === quarto) && b.inicio <= dia && b.fim >= dia);
export const hospedesEm = (quarto: string, dia: string, rs: Reserva[], ignora?: string) => rs.filter((r) => r.quarto_id === quarto && ocupa(r) && r.id !== ignora && r.entrada <= dia && r.saida > dia);
/** Vagas livres em todas as noites do período (a noite da saída não conta). */
export function vagasLivres(q: Quarto, entrada: string, saida: string, rs: Reserva[], bs: Bloqueio[], modo: AlojConfig['modo'], ignora?: string) {
  if (!q.ativo) return 0;
  let pico = 0;
  for (let i = 0, n = diarias(entrada, saida); i < n; i++) {
    const dia = somaDias(entrada, i);
    if (fechadoEm(q.id, dia, bs)) return 0;
    pico = Math.max(pico, hospedesEm(q.id, dia, rs, ignora).reduce((s, r) => s + r.pessoas, 0));
  }
  return modo === 'vaga' ? Math.max(0, q.vagas - pico) : pico ? 0 : q.vagas;
}

/** Quartos e vagas para o associado escolher, sem mostrar quem está hospedado. */
export async function opcoesAlojamento(entrada: string, saida: string): Promise<OpcaoQuarto[]> {
  if (DEMO) {
    const [qs, rs, bs, cs] = await Promise.all([list<Quarto>('alojamento_quartos'), list<Reserva>('alojamento_reservas'), list<Bloqueio>('alojamento_bloqueios'), list<AlojConfig>('alojamento_config')]);
    return qs.filter((q) => q.ativo).map((q) => ({ ...q, livres: vagasLivres(q, entrada, saida, rs, bs, cs[0]?.modo) })).sort((a, b) => a.nome.localeCompare(b.nome));
  }
  const { data, error } = await supabase!.rpc('alojamento_opcoes', { p_entrada: entrada, p_saida: saida });
  if (error) throw error;
  return (data ?? []) as OpcaoQuarto[];
}

type DadosReserva = Pick<Reserva, 'quarto_id' | 'entrada' | 'saida' | 'pessoas' | 'acompanhantes' | 'observacao' | 'telefone'>;
export async function pedirReserva(a: Associado, dados: DadosReserva, q: OpcaoQuarto, modo: AlojConfig['modo']) {
  const linha = { ...dados, associado_id: a.id, status: 'solicitada' };
  if (DEMO) { await save('alojamento_reservas', { ...linha, quarto_nome: q.nome, hospede: a.nome, valor_total: valorReserva(q.valor_diaria, diarias(dados.entrada, dados.saida), dados.pessoas, modo), criado_em: nowIso() }); return; }
  // sem leitura de volta e sem upsert: o associado só tem permissão de incluir
  await inserirVarios('alojamento_reservas', [linha]);
}
export async function cancelarReserva(id: string) {
  if (DEMO) return atualizar('alojamento_reservas', id, { status: 'cancelada' });
  const { error } = await supabase!.rpc('cancelar_reserva_alojamento', { p_id: id });
  if (error) throw error;
  emit('alojamento_reservas');
}
export const podeCancelar = (r: Reserva) => r.status === 'solicitada' || (r.status === 'confirmada' && r.entrada > todayIso());
