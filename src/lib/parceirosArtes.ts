// Artes dos parceiros já divulgadas pela ASPRA-MS. Usadas quando o parceiro
// ainda não tem imagem própria cadastrada no painel.
const ARTES: [string, string][] = [
  ['resultados', 'colegio-resultados'],
  ['tenis clube', 'tenis-clube'],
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
const LOGOS = new Set(['tenis-clube', 'wellhub', 'eco-park']);
export const arteEhLogo = (src?: string) => !!src && [...LOGOS].some((l) => src.endsWith(`/${l}.webp`));
export function artePadraoParceiro(nome: string): string | undefined {
  const n = ' ' + norm(nome) + ' ';
  const achado = ARTES.find(([chave]) => n.includes(' ' + chave + ' '));
  return achado ? `/artes-parceiros/${achado[1]}.webp` : undefined;
}
