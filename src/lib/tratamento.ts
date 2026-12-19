// Concordância de gênero no ofício: troca "Senhor(a)", "o(a)", "Prezado(a)"… pela forma certa,
// conforme o destinatário (detectado pelo nome/cargo ou escolhido no formulário).

export type Tratamento = 'auto' | 'm' | 'f' | 'manter';

const NEUTROS = new Set(('a o os as da do das dos de e ao à em no na nos nas para por com sua seu sra sr srs dr dra exmo exma exmº exmª ilmo ilma senhor senhora senhoria excelência excelentíssimo excelentíssima ilustríssimo ilustríssima magnífico magnífica ' +
  'comando comandante geral polícia policia militar militares corpo bombeiros bombeiro estado governo secretaria secretário secretária ministério ministro ministra tribunal justiça ' +
  'coronel tenente capitão capitã major sargento subtenente cabo soldado aspirante cadete general almirante brigadeiro delegado delegada qopm qobm qoem qoepm pm bm ' +
  'pmms cbmms ms mato grosso sul campo grande brasil república federal estadual municipal câmara assembleia legislativa prefeitura prefeito prefeita vereador vereadora deputado deputada senador senadora ' +
  'presidente vice diretor diretora coordenador coordenadora chefe gerente superintendente procurador procuradora promotor promotora juiz juíza desembargador desembargadora defensor defensora ' +
  'governador governadora conselheiro conselheira reitor reitora doutor doutora professor professora gabinete departamento divisão seção assessoria associação aspra ' +
  'delegacia prefeitura coordenadoria diretoria procuradoria promotoria defensoria ouvidoria corregedoria controladoria academia escola universidade fundação agência empresa companhia guarnição unidade força guarda marinha aeronáutica fazenda receita saúde segurança pública público defesa civil brigada cia batalhão região regional área gerência superintendência presidência chefia comissão junta vara comarca zona ordem oab educação cultura polícia-militar comando-geral tenente-coronel').split(' '));

const FEM_TITULOS = /\b(senhora|sra\.?|dra\.?|exma|ilma|ministra|secretária|delegada|prefeita|vereadora|deputada|senadora|diretora|coordenadora|procuradora|promotora|juíza|desembargadora|defensora|governadora|conselheira|reitora|doutora|professora|presidenta|comandanta|capitã|chefa)\b/i;
const MASC_TITULOS = /\b(senhor|sr\.?|dr\.?|exmo|ilmo|ministro|secretário|delegado|prefeito|vereador|deputado|senador|diretor|coordenador|procurador|promotor|juiz|desembargador|defensor|governador|conselheiro|reitor|doutor|professor)\b/i;

const FEM_E = new Set('alice denise simone aline jaqueline jacqueline daniele danielle michele michelle gisele giselle rose cleide ivone adriane eliane rosane viviane cristiane luciane tatiane josiane solange ivete elisete clarice beatrice berenice irene helene marlene darlene arlene ilse cibele ariane taline kelle elaine lene'.split(' '));
const FEM_OUTRAS = new Set('raquel isabel beatriz ester rute ruth lourdes inês ines carmen miriam ingrid liz luz edith judith nathaly nicole thais taís deise iris íris abigail mabel janet'.split(' '));
const MASC_A = new Set('luca nicola joshua jonas elias isaías isaias jeremias matias tobias zacarias garcia costa silva souza moura'.split(' '));

/** "m", "f" ou null (não deu para saber). */
export function detectarGenero(...textos: (string | null | undefined)[]): 'm' | 'f' | null {
  const t = textos.filter(Boolean).join(' ');
  if (FEM_TITULOS.test(t)) return 'f';
  // primeiro nome próprio que não seja cargo/órgão/posto
  const palavras = t.replace(/[(),.;:–-]/g, ' ').split(/\s+/).filter(Boolean);
  for (const p of palavras) {
    const w = p.toLowerCase();
    if (w.length < 3 || NEUTROS.has(w) || /\d/.test(w) || p[0] !== p[0].toUpperCase() || p[0] === p[0].toLowerCase()) continue;
    if (FEM_OUTRAS.has(w) || FEM_E.has(w) || /(ine|ane|ele|iele|ise|ice|ene|lene|ete|ilde|ude)$/.test(w)) return 'f';
    if (w.endsWith('a') && !MASC_A.has(w)) return 'f';
    return 'm';
  }
  if (MASC_TITULOS.test(t)) return 'm';
  return null;
}

/** Aplica a concordância: masculino tira o "(a)", feminino usa a forma feminina. */
export function aplicarTratamento(texto: string, g: 'm' | 'f' | null): string {
  if (!g || !texto) return texto;
  return texto.replace(/([A-Za-zÀ-ÿ]+)\((a|as|à|às)\)/g, (_m, base: string, suf: string) => {
    if (g === 'm') return base;
    const maiusc = base === base.toUpperCase() && base.length > 1;
    let r: string;
    const b = base.toLowerCase();
    if (b === 'ao') r = suf === 'às' ? 'às' : 'à';
    else if (b === 'aos') r = 'às';
    else if (/os$/.test(b)) r = base.slice(0, -2) + 'as';
    else if (/o$/.test(b)) r = base.slice(0, -1) + 'a';
    else if (/e$/.test(b) && suf === 'a') r = base.slice(0, -1) + 'a';
    else r = base + suf;
    return maiusc ? r.toUpperCase() : r;
  });
}

export function generoDoOficio(o: { tratamento?: Tratamento | null; destinatario?: string | null; cargo_destinatario?: string | null }): 'm' | 'f' | null {
  if (o.tratamento === 'manter') return null;
  if (o.tratamento === 'm' || o.tratamento === 'f') return o.tratamento;
  return detectarGenero(o.cargo_destinatario, o.destinatario);
}
