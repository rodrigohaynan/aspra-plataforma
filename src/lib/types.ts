// Tipos das tabelas da plataforma. Os nomes batem com as tabelas do Supabase
// (supabase/migrations/0001_plataforma.sql) e com as chaves do modo demonstração.

export type Situacao = 'ativo' | 'pendente' | 'inadimplente' | 'licenciado' | 'desligado' | 'falecido';
export type FormaPagamento = 'econsig' | 'pix' | 'boleto';

export interface Dependente {
  nome: string;
  parentesco: string;
  nascimento?: string;
  cpf?: string;
}

export type Genero = 'mulher' | 'homem' | 'outro' | 'nao_informado';
export interface Associado {
  categoria_associativa?: 'mantenedor' | null;
  genero?: Genero | null;
  id: string;
  nome: string;
  nome_guerra?: string;
  cpf: string;
  matricula?: string;
  graduacao?: string; // Sd, Cb, 3º Sgt...
  corporacao?: 'PMMS' | 'CBMMS';
  unidade?: string; // batalhão / unidade
  situacao_funcional?: 'ativa' | 'reserva' | 'reformado' | 'pensionista';
  nascimento?: string;
  telefone?: string;
  email?: string;
  cidade?: string;
  endereco?: string;
  forma_pagamento?: FormaPagamento;
  mensalidade?: number;
  situacao: Situacao;
  filiado_em?: string;
  numero_carteirinha?: string;
  /** Código aleatório do QR Code do cartão; trocar invalida cartões antigos. */
  token_carteirinha?: string;
  dependentes?: Dependente[];
  indicado_por?: string | null;
  ficha_filiacao?: string | null;
  desfiliado_em?: string | null;
  motivo_desfiliacao?: string | null;
  ficha_desfiliacao?: string | null;
  observacoes?: string;
  foto?: string;
  criado_em: string;
  atualizado_em?: string;
}

export interface Filiacao {
  genero?: Genero | null;
  id: string;
  nome: string;
  cpf: string;
  matricula?: string;
  graduacao?: string;
  corporacao?: 'PMMS' | 'CBMMS';
  unidade?: string;
  situacao_funcional?: string;
  nascimento?: string;
  telefone: string;
  email?: string;
  cidade?: string;
  endereco?: string;
  forma_pagamento: FormaPagamento;
  rg?: string;
  estado_civil?: string;
  escolaridade?: string;
  area_formacao?: string;
  nome_guerra?: string;
  bairro?: string;
  numero_endereco?: string;
  complemento?: string;
  uf?: string;
  cep?: string;
  telefone_alternativo?: string;
  dependentes?: Dependente[];
  documento_foto?: string; // imagem da frente ou PDF
  documento_verso?: string;
  assinatura_foto?: string;
  termo_versao?: string;
  termo_texto?: string;
  assinado_em?: string;
  identidade_conferida?: boolean;
  conferido_em?: string;
  conferido_por?: string;
  indicado_por?: string | null;
  aceite_lgpd?: boolean;
  autoriza_imagem?: boolean | null;
  aceite_estatuto: boolean;
  status: 'recebida' | 'aprovada' | 'recusada';
  motivo?: string;
  criado_em: string;
}

export const CATEGORIAS_NOTICIA = [
  'Institucional',
  'Jurídico',
  'Representação',
  'Eventos',
  'Parceiros',
  'Concursos e cursos',
  'Nota oficial',
  'Editais',
] as const;
export type CategoriaNoticia = (typeof CATEGORIAS_NOTICIA)[number];

export interface Noticia {
  id: string;
  titulo: string;
  slug: string;
  categoria: CategoriaNoticia;
  resumo: string;
  corpo: string;
  imagem?: string;
  autor?: string;
  destaque?: boolean;
  publicada: boolean;
  publicada_em: string;
  /** Tira do site sem excluir. */
  oculta?: boolean;
  enviada_aprovacao?: boolean;
  aprov_presidente_por?: string | null;
  aprov_presidente_id?: string | null;
  aprov_presidente_em?: string | null;
  aprov_comunicacao_por?: string | null;
  aprov_comunicacao_id?: string | null;
  aprov_comunicacao_em?: string | null;
  legenda_social?: string;
  criado_em: string;
}

export interface Evento {
  id: string;
  titulo: string;
  inicio: string; // ISO data-hora
  fim?: string;
  local?: string;
  descricao?: string;
  agenda: 'diretoria' | 'secretaria' | 'juridico' | 'eventos';
  publico: boolean; // aparece na agenda do site
  pauta?: string;
  ata?: string;
  criado_em: string;
}

export interface Parceiro {
  id: string;
  nome: string;
  categoria: string;
  desconto: string;
  descricao?: string;
  cidade?: string;
  telefone?: string;
  site?: string;
  logo?: string;
  logo_zoom?: number;
  logo_x?: number;
  logo_y?: number;
  contrato_inicio?: string;
  contrato_fim?: string;
  ativo: boolean;
  criado_em: string;
}

export interface Oficio {
  id: string;
  numero: number;
  ano: number;
  destinatario: string;
  cargo_destinatario?: string;
  assunto: string;
  corpo: string;
  setor: string;
  assinante: string;
  cargo_assinante?: string | null;
  endereco_destinatario?: string | null;
  tratamento?: 'auto' | 'm' | 'f' | 'manter';
  prazo_resposta?: string;
  status: 'rascunho' | 'enviado' | 'respondido';
  criado_em: string;
}

export interface Aviso {
  id: string;
  titulo: string;
  texto: string;
  publico: 'associados' | 'equipe';
  criado_em: string;
}

export interface ContatoSite {
  id: string;
  nome: string;
  telefone?: string;
  email?: string;
  assunto: string;
  mensagem: string;
  lida: boolean;
  situacao?: 'nova' | 'encaminhada' | 'respondida';
  encaminhada_para?: string | null;
  encaminhada_nome?: string | null;
  criado_em: string;
}
export interface ContatoHistorico {
  id: string;
  contato_id: string;
  acao: 'encaminhou' | 'respondeu' | 'reabriu' | 'anotou';
  texto: string;
  quem: string;
  criado_em: string;
}

export interface Modelo {
  id: string;
  tipo: 'aniversario' | 'cobranca' | 'boas_vindas' | 'evento' | 'livre';
  nome: string;
  texto: string;
  imagem?: string | null;
  /** Layout da arte de aniversário (definido pela Comunicação). */
  arte?: import('./arteAniversario').ArteConfig | null;
}
export interface EnvioMensagem {
  id: string;
  associado_id: string;
  tipo: string;
  referencia: string;
  com_imagem?: boolean;
  enviado_por?: string | null;
  enviado_em: string;
}

export const SETORES = [
  { id: 'presidencia', nome: 'Presidência', cor: '#10293f' },
  { id: 'vice', nome: 'Vice-presidência', cor: '#264b73' },
  { id: 'secretaria', nome: 'Secretaria', cor: '#1f9d55' },
  { id: 'financeiro', nome: 'Financeiro', cor: '#0f7b8a' },
  { id: 'administrativo', nome: 'Administrativo', cor: '#6b7a8f' },
  { id: 'juridico', nome: 'Jurídico', cor: '#7a4bd1' },
  { id: 'eventos', nome: 'Atividades Sociais e Eventos', cor: '#e0891a' },
  { id: 'mulheres', nome: 'Mulheres', cor: '#d14b8f' },
  { id: 'conselho_fiscal', nome: 'Conselho Fiscal', cor: '#8a6d1f' },
  { id: 'comunicacao', nome: 'Relações Institucionais e Comunicação Social', cor: '#176a84' },
  { id: 'fass', nome: 'Assistência Social e Saúde (FASS)', cor: '#127565' },
  { id: 'conselho_consultivo', nome: 'Conselho Consultivo', cor: '#596577' },
  { id: 'regionais', nome: 'Coordenadorias Regionais', cor: '#54743d' },
  { id: 'conselho_recursos', nome: 'Conselho de Recursos', cor: '#785e44' },
] as const;
export type SetorId = (typeof SETORES)[number]['id'];

export const MODULOS = [
  { id: 'painel', nome: 'Visão geral' },
  { id: 'associados', nome: 'Associados' },
  { id: 'importar', nome: 'Importar planilhas' },
  { id: 'filiacoes', nome: 'Filiações do site' },
  { id: 'noticias', nome: 'Notícias' },
  { id: 'agenda', nome: 'Agendas' },
  { id: 'oficios', nome: 'Ofícios' },
  { id: 'parceiros', nome: 'Parceiros' },
  { id: 'mensagens', nome: 'Mensagens prontas' },
  { id: 'contatos', nome: 'Fale conosco' },
  { id: 'usuarios', nome: 'Usuários e acessos' },
] as const;
export type ModuloId = (typeof MODULOS)[number]['id'];
export type Nivel = 'editar' | 'ver' | 'nenhum';

export interface UsuarioEquipe {
  id: string;
  nome: string;
  cpf: string;
  cargo: string;
  setor: SetorId;
  setores_adicionais?: SetorId[];
  auth_user_id?: string | null;
  admin: boolean;
  ativo: boolean;
  permissoes?: Partial<Record<ModuloId, Nivel>>;
  criado_em: string;
}

export interface RegistroAuditoria {
  id: string;
  quem: string;
  acao: string;
  tabela: string;
  registro?: string;
  criado_em: string;
}
