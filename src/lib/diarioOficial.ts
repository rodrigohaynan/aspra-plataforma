// Conferência do Diário Oficial: acha os nomes dos associados no PDF, dentro do próprio navegador.
import type { Associado } from './types';

export interface Citacao { associado: Associado; pagina: number; antes: string; nome: string; depois: string; matricula: boolean }

/** Só letras e números, sem acento, com a posição de cada um no texto original (espaços e hífens de quebra de linha não atrapalham). */
function compactar(texto: string) {
  let s = '';
  const pos: number[] = [];
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i].normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    for (const x of c) { s += x; pos.push(i); }
  }
  return { s, pos };
}
const letra = (c: string | undefined) => !!c && /\p{L}/u.test(c);
const junta = (s: string) => s.replace(/\s+/g, ' ');

/** Procura cada associado em cada página, mais a emenda com a página seguinte. */
export function procurarAssociados(paginas: string[], associados: Associado[]): Citacao[] {
  const alvos = associados
    .filter((a) => !['desligado', 'falecido'].includes(a.situacao))
    .map((a) => ({ a, nome: compactar(a.nome).s, mat: (a.matricula ?? '').replace(/\D/g, '').replace(/^0+/, '') }))
    .filter((x) => x.a.nome.trim().includes(' ') && x.nome.length >= 8);
  const achados: Citacao[] = [];
  paginas.forEach((pagina, n) => {
    const texto = pagina + '\n' + (paginas[n + 1] ?? '').slice(0, 300);
    const { s, pos } = compactar(texto);
    for (const { a, nome, mat } of alvos) {
      for (let i = s.indexOf(nome); i >= 0; i = s.indexOf(nome, i + nome.length)) {
        const ini = pos[i];
        const fim = pos[i + nome.length - 1] + 1;
        if (ini >= pagina.length) break; // começa na página seguinte: será contado lá
        if (letra(texto[ini - 1]) || letra(texto[fim])) continue; // pedaço de outra palavra
        const antes = texto.slice(Math.max(0, ini - 160), ini);
        const depois = texto.slice(fim, fim + 260);
        achados.push({ associado: a, pagina: n + 1, antes: junta(antes), nome: junta(texto.slice(ini, fim)), depois: junta(depois), matricula: mat.length >= 5 && (antes + ' ' + depois).replace(/[.\-/](?=\d)/g, '').includes(mat) });
      }
    }
  });
  return achados.sort((x, y) => x.pagina - y.pagina || x.associado.nome.localeCompare(y.associado.nome));
}
