// Artes dos parceiros já divulgadas pela ASPRA-MS. Usadas quando o parceiro
// ainda não tem imagem própria cadastrada no painel.
const ARTES: [string, string][] = [
  ['resultados', 'colegio-resultados'],
  ['tenis clube', 'tenis-clube-piscina'],
  ['wellhub', 'wellhub'],
  ['gympass', 'wellhub'],
  ['eco park', 'eco-park'],
  ['ecopark', 'eco-park'],
  ['odontologica nacional', 'clinica-odontologica-nacional'],
  ['martinica', 'martinica'],
  ['minha lavanderia', 'minha-lavanderia'],
  ['maranatha', 'maranatha-pet-shop'],
  ['amarelinha', 'escola-amarelinha'],
  ['yellow', 'escola-amarelinha'],
  ['a banca', 'a-banca'],
  ['visao', 'oticas-mais-visao'],
];
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Imagens que são logotipo: aparecem inteiras, sobre fundo branco (sem recorte). */
const LOGOS = new Set(['wellhub', 'eco-park', 'escola-amarelinha', 'a-banca']);
export const arteEhLogo = (src?: string) => !!src && [...LOGOS].some((l) => src.endsWith(`/${l}.webp`));
/** Fotos com a logo no alto: se o cartão cortar, corta embaixo. */
export const arteComLogoNoAlto = (src?: string) => !!src && src.endsWith('/tenis-clube-piscina.webp');
/** Cor de fundo igual à da própria logo, para a imagem ocupar o card inteiro sem cortar nada. */
const FUNDO: Record<string, string> = { wellhub: '#e3355c', 'eco-park': '#fdec8c', 'escola-amarelinha': '#ffffff', 'a-banca': '#000000' };
export const fundoLogo = (src?: string) => (src ? FUNDO[src.split('/').pop()!.replace('.webp', '')] : undefined);
export function artePadraoParceiro(nome: string): string | undefined {
  const n = ' ' + norm(nome) + ' ';
  const achado = ARTES.find(([chave]) => n.includes(' ' + chave + ' '));
  return achado ? `/artes-parceiros/${achado[1]}.webp` : undefined;
}
