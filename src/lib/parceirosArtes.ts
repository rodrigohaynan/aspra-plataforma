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
const LOGOS = new Set(['tenis-clube', 'wellhub', 'eco-park', 'escola-amarelinha', 'a-banca']);
export const arteEhLogo = (src?: string) => !!src && [...LOGOS].some((l) => src.endsWith(`/${l}.webp`));
/** Cor de fundo igual à da própria logo, para a imagem ocupar o card inteiro sem cortar nada. */
const FUNDO: Record<string, string> = { wellhub: '#e3355c', 'eco-park': '#fdec8c', 'tenis-clube': '#ffffff', 'escola-amarelinha': '#ffffff', 'a-banca': '#000000' };
export const fundoLogo = (src?: string) => (src ? FUNDO[src.split('/').pop()!.replace('.webp', '')] : undefined);
export function artePadraoParceiro(nome: string): string | undefined {
  const n = ' ' + norm(nome) + ' ';
  const achado = ARTES.find(([chave]) => n.includes(' ' + chave + ' '));
  return achado ? `/artes-parceiros/${achado[1]}.webp` : undefined;
}

// Palavras que não diferenciam um parceiro de outro ("A Martinica" = "Martinica",
// "Óticas + Visão e lojas participantes" = "Óticas + Visão").
const GENERICAS = new Set(['a', 'o', 'as', 'os', 'e', 'de', 'da', 'do', 'das', 'dos', 'lojas', 'loja', 'participantes', 'unidades', 'rede']);
const chaveNome = (s: string) => norm(s).split(' ').filter((w) => w && !GENERICAS.has(w)).join(' ');

/** Outro parceiro com nome igual ou contido no nome informado (para não cadastrar o mesmo duas vezes). */
export function parceiroRepetido<T extends { id?: string; nome: string }>(nome: string, lista: T[], idAtual?: string): T | undefined {
  const k = chaveNome(nome);
  if (!k) return undefined;
  return lista.find((p) => {
    if (p.id === idAtual) return false;
    const o = chaveNome(p.nome);
    return !!o && (o === k || (' ' + k + ' ').includes(' ' + o + ' ') || (' ' + o + ' ').includes(' ' + k + ' '));
  });
}
