import type { UsuarioEquipe } from './types';

/** Área financeira: Financeiro, Secretaria, Presidência, Vice, Conselho Fiscal (leitura) e administradores. */
export const veFinancas = (u: UsuarioEquipe) => u.admin || ['financeiro', 'secretaria', 'presidencia', 'vice', 'conselho_fiscal'].includes(u.setor);
/** Quem lança despesas e cadastra fornecedores. */
export const lancaDespesa = (u: UsuarioEquipe) => u.admin || ['financeiro', 'secretaria'].includes(u.setor);
/** Quem aprova, recusa e registra pagamento. */
export const aprovaDespesa = (u: UsuarioEquipe) => u.admin || u.setor === 'financeiro';

export type StatusDespesa = 'aguardando' | 'aprovada' | 'recusada' | 'paga' | 'cancelada';
export interface Despesa {
  id: string;
  tipo: 'despesa' | 'compra';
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

/** Plano de contas simplificado de despesas de uma associação. */
export const PLANO_DESPESAS: { grupo: string; categorias: string[] }[] = [
  { grupo: 'Pessoal', categorias: ['Salários', 'Encargos (INSS, FGTS, IRRF)', 'Férias e 13º', 'Vale-transporte e benefícios', 'Ajuda de custo e diárias', 'Rescisões'] },
  { grupo: 'Ocupação da sede', categorias: ['Aluguel', 'Condomínio e IPTU', 'Energia elétrica', 'Água e esgoto', 'Telefone e internet', 'Manutenção e reparos'] },
  { grupo: 'Administrativas', categorias: ['Material de escritório', 'Limpeza e copa', 'Correios e cartório', 'Sistemas e softwares', 'Combustível e transporte', 'Viagens e hospedagem'] },
  { grupo: 'Serviços de terceiros', categorias: ['Contabilidade', 'Assessoria jurídica', 'Comunicação e marketing', 'Tecnologia e suporte', 'Segurança e vigilância', 'Outros serviços'] },
  { grupo: 'Atividades associativas', categorias: ['Eventos e confraternizações', 'Ações sociais e FASS', 'Representação institucional', 'Brindes e materiais', 'Apoios e patrocínios'] },
  { grupo: 'Financeiras e tributárias', categorias: ['Tarifas bancárias', 'Juros e multas', 'Impostos e taxas'] },
  { grupo: 'Investimentos', categorias: ['Móveis e equipamentos', 'Obras e benfeitorias', 'Veículos'] },
  { grupo: 'Outras despesas', categorias: ['Outros'] },
];
export const grupoDaCategoria = (c: string) => PLANO_DESPESAS.find((g) => g.categorias.includes(c))?.grupo ?? 'Outras despesas';
export const FORMAS_PAGAMENTO = ['Pix', 'Transferência', 'Boleto', 'Débito automático', 'Cartão', 'Dinheiro'];
