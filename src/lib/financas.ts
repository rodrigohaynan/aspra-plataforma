import type { UsuarioEquipe } from './types';

/** Delegação definida pelo Diretor Financeiro (tabela financeiro_config). */
export interface ConfigFin {
  id?: number;
  secretaria_ver: boolean;
  secretaria_lancar: boolean;
  secretaria_fornecedores: boolean;
  secretaria_relatorios: boolean;
  /** null: aval só quando o Financeiro pedir; 0: toda despesa aprovada precisa de aval. */
  aval_acima: number | null;
  atualizado_por?: string | null;
  atualizado_em?: string | null;
}
export const CONFIG_FIN_PADRAO: ConfigFin = { secretaria_ver: true, secretaria_lancar: true, secretaria_fornecedores: true, secretaria_relatorios: false, aval_acima: null };
let cfg: ConfigFin = CONFIG_FIN_PADRAO;
/** Chamado pelo layout do painel quando a configuração é lida do banco. */
export const aplicarConfigFin = (c?: Partial<ConfigFin> | null) => { const n = { ...CONFIG_FIN_PADRAO, ...(c ?? {}) }; if (JSON.stringify(n) !== JSON.stringify(cfg)) cfg = n; };
export const configFin = () => cfg;

const ehSecretaria = (u: UsuarioEquipe) => u.setor === 'secretaria' || !!u.setores_adicionais?.includes('secretaria');
/** Gestão financeira é do Diretor Financeiro; Presidência, Vice e Conselho Fiscal acompanham; Secretaria só se o Financeiro delegar. */
export const veFinancas = (u: UsuarioEquipe) => u.admin || ['financeiro', 'presidencia', 'vice', 'conselho_fiscal'].includes(u.setor) || (ehSecretaria(u) && cfg.secretaria_ver);
/** Quem lança despesas: Financeiro e, se delegado, a Secretaria. */
export const lancaDespesa = (u: UsuarioEquipe) => u.admin || u.setor === 'financeiro' || (ehSecretaria(u) && cfg.secretaria_lancar);
export const cadastraFornecedor = (u: UsuarioEquipe) => u.admin || u.setor === 'financeiro' || (ehSecretaria(u) && cfg.secretaria_fornecedores);
export const enviaContabil = (u: UsuarioEquipe) => u.admin || u.setor === 'financeiro' || (ehSecretaria(u) && cfg.secretaria_relatorios);
/** Quem aprova, recusa, registra pagamento e define a delegação. */
export const aprovaDespesa = (u: UsuarioEquipe) => u.admin || u.setor === 'financeiro';
/** Quem dá ou nega o aval. */
export const daAval = (u: UsuarioEquipe) => u.admin || u.setor === 'presidencia';
/** Despesa que exige aval: acima do limite, ou reembolso do próprio Financeiro. */
export const precisaAval = (d: Despesa, u: UsuarioEquipe) => d.aval_status == null && ((cfg.aval_acima != null && Number(d.valor) > Number(cfg.aval_acima)) || (d.tipo === 'reembolso' && d.solicitante_id === u.id && !daAval(u)));

export type StatusDespesa = 'aguardando' | 'aprovada' | 'recusada' | 'paga' | 'cancelada';
export interface Despesa {
  id: string;
  tipo: 'despesa' | 'compra' | 'reembolso';
  descricao: string;
  grupo: string;
  categoria: string;
  fornecedor_id?: string | null;
  valor: number;
  competencia: string;
  vencimento?: string | null;
  forma_pagamento?: string | null;
  documento_ref?: string | null;
  setor_solicitante?: string | null;
  justificativa?: string | null;
  status: StatusDespesa;
  solicitado_por?: string | null;
  solicitado_em?: string | null;
  aprovado_por?: string | null;
  aprovado_em?: string | null;
  motivo_recusa?: string | null;
  pago_em?: string | null;
  pago_registrado_por?: string | null;
  aval_status?: 'pendente' | 'aprovado' | 'negado' | null;
  aval_pedido_por?: string | null;
  aval_pedido_em?: string | null;
  aval_por?: string | null;
  aval_em?: string | null;
  aval_obs?: string | null;
  /** Preenchido quando o pedido veio de um diretor. */
  solicitante_id?: string | null;
  /** Conta mensal que deu origem ao lançamento. */
  mensal_id?: string | null;
  comprovante?: string | null;
  chave_pix?: string | null;
  gasto_em?: string | null;
  criado_em: string;
}
export type TipoFornecedor = 'fornecedor' | 'prestador' | 'funcionario' | 'orgao';
export interface Fornecedor {
  id: string;
  tipo: TipoFornecedor;
  nome: string;
  documento?: string | null;
  categoria: string;
  contato?: string | null;
  telefone?: string | null;
  email?: string | null;
  chave_pix?: string | null;
  observacao?: string | null;
  ativo: boolean;
  criado_em: string;
}

export const STATUS_DESPESA: Record<StatusDespesa, { nome: string; cor: string }> = {
  aguardando: { nome: 'Aguardando aprovação', cor: 'ouro' },
  aprovada: { nome: 'Aprovada · a pagar', cor: 'azul' },
  paga: { nome: 'Paga', cor: 'verde' },
  recusada: { nome: 'Recusada', cor: 'vermelho' },
  cancelada: { nome: 'Cancelada', cor: '' },
};

export const TIPOS_FORNECEDOR: Record<TipoFornecedor, string> = {
  fornecedor: 'Fornecedor',
  prestador: 'Prestador de serviço',
  funcionario: 'Funcionário',
  orgao: 'Órgão público / banco',
};

/** Grupos com aba própria em Despesas e compras (pedido do Financeiro em 01/01/2027). */
export type GrupoComAba = 'Segurança Cassems' | 'Diretoria';
/** Plano de contas simplificado de despesas de uma associação. */
export const PLANO_DESPESAS: { grupo: string; categorias: string[] }[] = [
  { grupo: 'Pessoal', categorias: ['Salários', 'Encargos (INSS, FGTS, IRRF)', 'Férias e 13º', 'Vale-transporte e benefícios', 'Ajuda de custo e diárias', 'Rescisões'] },
  { grupo: 'Ocupação da sede', categorias: ['Aluguel', 'Condomínio e IPTU', 'Energia elétrica', 'Água e esgoto', 'Telefone e internet', 'Manutenção e reparos'] },
  { grupo: 'Administrativas', categorias: ['Material de escritório', 'Limpeza e copa', 'Correios e cartório', 'Sistemas e softwares', 'Combustível e transporte', 'Viagens e hospedagem'] },
  { grupo: 'Serviços de terceiros', categorias: ['Contabilidade', 'Assessoria jurídica', 'Comunicação e marketing', 'Tecnologia e suporte', 'Segurança e vigilância', 'Outros serviços'] },
  { grupo: 'Segurança Cassems', categorias: ['Segurança Cassems'] },
  { grupo: 'Diretoria', categorias: ['Ajuda de custo da diretoria', 'Bonificação da diretoria'] },
  { grupo: 'Atividades associativas', categorias: ['Eventos e confraternizações', 'Ações sociais e FASS', 'Representação institucional', 'Brindes e materiais', 'Apoios e patrocínios'] },
  { grupo: 'Financeiras e tributárias', categorias: ['Tarifas bancárias', 'Juros e multas', 'Impostos e taxas'] },
  { grupo: 'Investimentos', categorias: ['Móveis e equipamentos', 'Obras e benfeitorias', 'Veículos'] },
  { grupo: 'Outras despesas', categorias: ['Outros'] },
];
export const grupoDaCategoria = (c: string) => PLANO_DESPESAS.find((g) => g.categorias.includes(c))?.grupo ?? 'Outras despesas';
export const FORMAS_PAGAMENTO = ['Pix', 'Transferência', 'Boleto', 'Débito automático', 'Cartão', 'Dinheiro'];
