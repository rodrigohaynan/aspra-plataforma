// Dados institucionais e endereços. Ajuste aqui e o site todo acompanha.

export const ORG = {
  sigla: 'ASPRA-MS',
  nome: 'Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul',
  lema: 'União e Justiça',
  cnpj: '01.464.939/0001-70',
  utilidadePublica: 'Lei Estadual nº 4.694, de 08/07/2015',
  endereco: 'Rua Bilac Pinto, nº 131 · Jardim Parati · Campo Grande/MS · CEP 79081-540',
  enderecoCurto: 'Rua Bilac Pinto, nº 131 · Jardim Parati · Campo Grande-MS',
  telefone: '(67) 98131-0179',
  whatsapp: '5567981310179',
  email: 'asprams@hotmail.com',
  horario: 'Seg a Sex, 8h às 12h e 13h às 17h',
  slogan: 'ASPRA somos todos nós',
  instagram: 'aspra.ms',
  facebook: 'ms.aspra',
  site: 'asprams.com.br',
  hashtags: ['#ASPRAMS', '#UniãoEJustiça', '#PMMS', '#CBMMS', '#Praças'],
};

/** Endereço do sistema jurídico (projeto aspra-juridico). Pode ser trocado por VITE_JURIDICO_URL. */
export const JURIDICO_URL: string =
  (import.meta.env.VITE_JURIDICO_URL as string | undefined) || 'https://aspra-juridico.netlify.app';

/** Endereço público do site, usado nos links de compartilhamento. */
export const SITE_URL: string =
  (import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin;

/** Brasão com contorno branco fino (padrão para fundos escuros e artes). */
export const BRASAO = '/brand/brasao-contorno-256.png';
export const BRASAO_GRANDE = '/brand/brasao-contorno-512.png';
export const BRASAO_ARTE = '/brand/brasao-contorno-1024.png';

/** Números da faixa animada do site. Atualize aqui (ou peça para atualizar) quando mudarem.
 *  convenios = 0 conta automaticamente os parceiros ativos cadastrados. */
export const NUMEROS_SITE = {
  associados: 330, // associados ativos (aproximado: confirmar com a Secretaria)
  fundacao: 1996, // 8 de maio de 1996
  convenios: 0,
};
