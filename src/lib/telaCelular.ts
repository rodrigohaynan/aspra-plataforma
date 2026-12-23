// Modo "Site para computador" do Chrome no celular: ele ignora a etiqueta viewport e desenha a página
// com 980 px de largura, tudo minúsculo. Aqui o site volta ao tamanho do celular sozinho:
// 1) aumenta a página (zoom) na proporção entre os 980 px e a largura real do aparelho;
// 2) refaz as regras de largura (@media) e as medidas em vw/vh do CSS para a largura real.
// Em navegador normal nada disso roda.

let fator = 1;
/** true quando a página foi ajustada (o navegador está em "Site para computador"). */
export const telaAjustada = () => fator !== 1;

/** Celular em pé: screen.width é o tamanho real do aparelho, mesmo nesse modo. */
export const ehCelular = () => window.screen.width < 600;
const calcular = () => (ehCelular() && window.innerWidth >= 900 ? window.innerWidth / window.screen.width : 1);

const midias = new Map<CSSMediaRule, string>();
const estilos = new Map<CSSStyleRule, string>();

/** "(max-width: 640px)" vira uma condição sempre verdadeira ou sempre falsa, conforme a largura real. */
const refazerMidia = (texto: string, largura: number) =>
  texto.replace(/\((max|min)-width:\s*([\d.]+)px\)/g, (_, tipo: string, px: string) =>
    (tipo === 'max' ? largura <= Number(px) : largura >= Number(px)) ? '(min-width: 0px)' : '(max-width: 0px)');

/** O navegador aumenta também as medidas de tela (100vw viraria 2,5 telas): divide pelo zoom. */
const UNIDADE = /(-?\d*\.?\d+)([dsl]?v[wh])\b/g;

function percorrer(regras: CSSRuleList, largura: number) {
  for (const r of Array.from(regras)) {
    if (r instanceof CSSMediaRule) {
      const novo = refazerMidia(r.media.mediaText, largura);
      if (novo !== r.media.mediaText) {
        midias.set(r, r.media.mediaText);
        r.media.mediaText = novo;
      }
    } else if (r instanceof CSSStyleRule) {
      const css = r.style.cssText;
      const novo = css.replace(UNIDADE, `calc($1$2 / ${fator})`);
      if (novo !== css) {
        estilos.set(r, css);
        r.style.cssText = novo;
      }
    }
    const filhas = (r as CSSGroupingRule).cssRules;
    if (filhas?.length) percorrer(filhas, largura);
  }
}

function ajustar() {
  const novo = calcular();
  if (Math.abs(novo - fator) < 0.01) return;
  midias.forEach((t, r) => { r.media.mediaText = t; });
  estilos.forEach((t, r) => { r.style.cssText = t; });
  midias.clear();
  estilos.clear();
  fator = novo;
  const raiz = document.documentElement.style;
  raiz.setProperty('zoom', fator === 1 ? '' : String(fator));
  // o Chrome também aumenta sozinho alguns textos em página larga: desliga para não somar
  raiz.setProperty('text-size-adjust', fator === 1 ? '' : '100%');
  if (fator === 1) return;
  for (const folha of Array.from(document.styleSheets)) {
    try { percorrer(folha.cssRules, window.screen.width); } catch { /* folha de outro site: fica como está */ }
  }
}

/** Chamado uma vez, antes de desenhar a página. Se algo falhar, o site segue como o navegador mostra. */
export function ajustarTelaCelular() {
  const fn = () => { try { ajustar(); } catch { /* sem ajuste */ } };
  fn();
  window.addEventListener('resize', fn); // girar o celular
}
