// Lê a tabela do relatório do Econsig em PDF, no próprio navegador. Só os valores são aproveitados: nomes e CPFs não saem daqui.

export interface Pedaco { texto: string; x: number; y: number; largura: number; altura: number }
export interface TabelaPdf {
  /** Uma linha por desconto: { 'Valor do desconto': '45,90' }. Coluna vazia vem como ''. */
  linhas: Record<string, string>[];
  /** Linhas de total ou subtotal impressas no PDF: não entram na soma, servem para conferir. */
  totais: Record<string, string>[];
  /** Linhas com valor que não parecem desconto de uma pessoa: ficam fora da soma e são mostradas. */
  fora: string[];
  /** Mês do relatório ("Período: 11/2026"), como '2026-11'. */
  competencia?: string;
  /** Quantidade impressa em "Total de registros". */
  registros?: number;
  /** Descontos com situação diferente de "Liquidada", quando o relatório traz essa coluna. */
  naoLiquidadas: number;
}
interface Trecho { texto: string; x0: number; x1: number }
interface Linha { trechos: Trecho[]; valores: Trecho[]; texto: string }

const DINHEIRO = /(?<![\d.,/-])-?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}(?![\d%]|\s*%)/g;
const TOTAL = /^\W*(sub\s*-?\s*total|total|totais|soma|valor\s+total)\b/i;
/** CPF (inteiro ou com asteriscos) ou matrícula: o que mostra que a linha é de uma pessoa. */
const PESSOA = /[\d*x]{3}\.[\d*x]{3}\.[\d*x]{3}-[\d*x]{2}|(?<![\d.,/])\d[\d.]{3,}\d(?:-[\dxX])?(?![\d,/])/;

function montarLinhas(pedacos: Pedaco[]): Linha[] {
  const grupos: { y: number; itens: Pedaco[] }[] = [];
  for (const p of pedacos.filter((q) => q.texto.trim()).sort((a, b) => a.y - b.y)) {
    const g = grupos[grupos.length - 1];
    if (g && Math.abs(p.y - g.y) <= Math.max(2, p.altura * 0.4)) g.itens.push(p);
    else grupos.push({ y: p.y, itens: [p] });
  }
  return grupos.map(({ itens }) => {
    const trechos: Trecho[] = [];
    for (const p of itens.sort((a, b) => a.x - b.x)) {
      const u = trechos[trechos.length - 1];
      const vao = u ? p.x - u.x1 : Infinity;
      if (u && vao < p.altura * 0.6) {
        u.texto += (vao > p.altura * 0.15 ? ' ' : '') + p.texto;
        u.x1 = Math.max(u.x1, p.x + p.largura);
      } else trechos.push({ texto: p.texto, x0: p.x, x1: p.x + p.largura });
    }
    const valores = trechos.flatMap((t) => [...t.texto.matchAll(DINHEIRO)].map((m) => {
      const passo = (t.x1 - t.x0) / t.texto.length;
      return { texto: m[0], x0: t.x0 + m.index * passo, x1: t.x0 + (m.index + m[0].length) * passo };
    }));
    return { trechos, valores, texto: trechos.map((t) => t.texto.trim()).join(' ').replace(/\s+/g, ' ') };
  });
}

const cruza = (a: { x0: number; x1: number }, b: { x0: number; x1: number }) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);

/** Junta os valores que ficam um embaixo do outro. */
function acharColunas(linhas: Linha[]) {
  const n = linhas[0].valores.length;
  // Todas com a mesma quantidade de valores: vale a ordem, mesmo que o alinhamento varie.
  if (linhas.every((l) => l.valores.length === n)) {
    return linhas[0].valores.map((_, i) => ({ x0: Math.min(...linhas.map((l) => l.valores[i].x0)), x1: Math.max(...linhas.map((l) => l.valores[i].x1)) }));
  }
  const cols: { x0: number; x1: number }[] = [];
  for (const v of linhas.flatMap((l) => l.valores).sort((a, b) => a.x0 - b.x0)) {
    const c = cols.find((k) => cruza(k, v) > 0);
    if (c) { c.x0 = Math.min(c.x0, v.x0); c.x1 = Math.max(c.x1, v.x1); } else cols.push({ x0: v.x0, x1: v.x1 });
  }
  return cols.sort((a, b) => a.x0 - b.x0);
}

/** Recebe os textos de cada página com a posição (y cresce para baixo) e devolve a tabela de valores. */
export function lerTabelaEconsig(paginas: Pedaco[][]): TabelaPdf {
  const pags = paginas.map(montarLinhas);
  const comValor = pags.flat().filter((l) => l.valores.length);
  const candidatas = comValor.filter((l) => !TOTAL.test(l.texto) && /\p{L}|\d{5}/u.test(l.texto.replace(DINHEIRO, '').replace(/R\$/g, '')));
  const pessoas = candidatas.filter((l) => PESSOA.test(l.texto.replace(DINHEIRO, ' ')));
  // Se o relatório traz CPF ou matrícula, só essas linhas são descontos.
  const dados = pessoas.length * 2 >= candidatas.length ? pessoas : candidatas;
  if (!dados.length) return { linhas: [], totais: [], fora: comValor.map((l) => l.texto), naoLiquidadas: 0 };

  const cols = acharColunas(dados);
  const pag = pags.find((p) => p.includes(dados[0]))!;
  const inicio = pag.indexOf(dados[0]);
  // Cabeçalho: as linhas em colunas logo acima do primeiro desconto (o título do relatório é uma linha só e fica fora).
  const cabecalho = pag.slice(Math.max(0, inicio - 3), inicio).filter((l) => l.trechos.length > 1 && !l.valores.length);
  const nomes: string[] = [];
  cols.forEach((c, i) => {
    const titulo = (folga: number) => cabecalho.map((l) => {
      const t = l.trechos.map((x) => ({ x, d: cruza(x, c) })).filter(({ d }) => d > -folga).sort((a, b) => b.d - a.d)[0];
      return t?.x.texto.trim() ?? '';
    }).filter((t) => /\p{L}/u.test(t)).join(' ').replace(/\s+/g, ' ');
    // O título nem sempre fica bem em cima do valor: sem nada em cima, aceita o mais próximo, até 20 pontos ao lado.
    const achado = titulo(0) || titulo(20);
    const base = achado || `Valor ${i + 1} (ex.: ${dados.map((l) => l.valores[i]?.texto).find(Boolean) ?? ''})`;
    nomes.push(nomes.includes(base) ? `${base} (${i + 1}ª coluna)` : base);
  });
  const emColunas = (l: Linha) => {
    const r: Record<string, string> = Object.fromEntries(nomes.map((n) => [n, '']));
    l.valores.forEach((v, i) => {
      const k = l.valores.length === cols.length ? i : cols.map((c, j) => ({ j, d: cruza(c, v) })).sort((a, b) => b.d - a.d)[0].j;
      // Dois valores na mesma coluna: fica inválido de propósito, para a pessoa não importar uma soma errada.
      r[nomes[k]] = r[nomes[k]] ? `${r[nomes[k]]} | ${v.texto}` : v.texto;
    });
    return r;
  };
  const tudo = pags.flat().map((l) => l.texto);
  const periodo = tudo.map((t) => t.match(/per[ií]odo\s*:?\s*(0[1-9]|1[0-2])\/(20\d{2})(?!\/|\s*(?:a|at[ée]|-)\s*\d)/i)).find(Boolean);
  const registros = tudo.map((t) => t.match(/^total de registros\s*:?\s*([\d.]+)/i)).find(Boolean);
  const temSituacao = dados.some((l) => /liquidada/i.test(l.texto));
  return {
    competencia: periodo ? `${periodo[2]}-${periodo[1]}` : undefined,
    registros: registros ? Number(registros[1].replace(/\./g, '')) : undefined,
    naoLiquidadas: temSituacao ? dados.filter((l) => !/(?<!n[ãa]o )\bliquidada/i.test(l.texto)).length : 0,
    linhas: dados.map(emColunas),
    totais: comValor.filter((l) => TOTAL.test(l.texto)).map(emColunas),
    fora: candidatas.filter((l) => !dados.includes(l)).concat(comValor.filter((l) => !TOTAL.test(l.texto) && !candidatas.includes(l))).map((l) => l.texto),
  };
}

/** Abre o PDF e devolve a tabela, mais quantas páginas são só imagem. */
export async function lerEconsigPdf(file: File, progresso: (s: string) => void): Promise<TabelaPdf & { paginas: number; semTexto: number }> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await tarefa.promise;
    const paginas: Pedaco[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      if (n % 5 === 1) progresso(`Lendo página ${n} de ${doc.numPages}…`);
      const pag = await doc.getPage(n);
      const vp = pag.getViewport({ scale: 1 }); // já considera página deitada
      const { items } = await pag.getTextContent();
      paginas.push((items as { str?: string; width: number; transform: number[] }[]).filter((i) => i.str?.trim()).map((i) => {
        const t = pdfjs.Util.transform(vp.transform, i.transform);
        return { texto: i.str!, x: t[4], y: t[5], largura: i.width, altura: Math.hypot(t[2], t[3]) || 8 };
      }));
      pag.cleanup();
    }
    const semTexto = paginas.filter((p) => !p.length).length;
    if (semTexto === paginas.length) throw new Error('Este PDF é uma imagem (foto ou escaneado), sem texto para ler. Baixe o relatório em PDF direto do Econsig ou use a planilha.');
    const r = lerTabelaEconsig(paginas);
    if (!r.linhas.length) throw new Error('Não encontrei descontos com valor neste PDF. Confira se é o relatório do Econsig ou use a planilha.');
    return { ...r, paginas: paginas.length, semTexto };
  } catch (e) {
    if ((e as Error)?.name === 'PasswordException') throw new Error('Este PDF tem senha. Salve uma cópia sem senha e tente de novo.');
    if ((e as Error)?.name === 'InvalidPDFException') throw new Error('Não consegui abrir este PDF. O arquivo pode estar corrompido.');
    throw e;
  } finally { await tarefa.destroy(); }
}
