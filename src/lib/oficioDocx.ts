// Ofício em Word (.docx) sobre o papel timbrado oficial (public/brand/timbrado-oficio.docx):
// mantém cabeçalho, rodapé e detalhes laterais do arquivo enviado e troca só o corpo.
import { fmtDateLong } from './format';
import type { Oficio } from './types';
import { aplicarTratamento, generoDoOficio } from './tratamento';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const FONTE = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/>';
function run(t: string, negrito = false) {
  const partes = t.split('\n');
  return `<w:r><w:rPr>${FONTE}${negrito ? '<w:b/><w:bCs/>' : ''}</w:rPr>${partes.map((p, i) => `${i ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(p)}</w:t>`).join('')}</w:r>`;
}
function par(runs: string, opc: { alin?: 'left' | 'right' | 'center' | 'both'; recuo?: boolean; depois?: number; antes?: number } = {}) {
  return `<w:p><w:pPr><w:spacing w:before="${opc.antes ?? 0}" w:after="${opc.depois ?? 160}" w:line="360" w:lineRule="auto"/><w:ind w:left="0" w:right="-618"${opc.recuo ? ' w:firstLine="1134"' : ''}/><w:jc w:val="${opc.alin ?? 'left'}"/></w:pPr>${runs}</w:p>`;
}

/** Linhas do corpo exatamente como digitadas (sem apagar Enters; tira só espaços no fim). */
export const linhasCorpo = (t?: string) => (t ?? '').replace(/\r/g, '').replace(/\s+$/, '').split('\n').map((l) => l.replace(/\s+$/, ''));

export function corpoOficio(o: Oficio): string {
  const g = generoDoOficio(o);
  const num = `${String(o.numero).padStart(3, '0')}/${o.ano}`;
  const blocos = [
    par(run(`Ofício nº ${num} – ASPRA-MS`, true), { depois: 120 }),
    par(run(`Campo Grande – MS, ${fmtDateLong(o.criado_em)}.`), { alin: 'right', depois: 360 }),
    par(run(aplicarTratamento('A Sua Senhoria o(a) Senhor(a)', g)) + '<w:r><w:br/></w:r>' + run(o.destinatario ?? '', true) + (o.cargo_destinatario ? '<w:r><w:br/></w:r>' + run(o.cargo_destinatario) : '') + (o.endereco_destinatario?.trim() ? '<w:r><w:br/></w:r>' + run(o.endereco_destinatario.trim().split('\n').map((l) => l.trim()).join('\n')) : ''), { depois: 240 }),
    par(run('Assunto: ', true) + run(o.assunto ?? ''), { depois: 240 }),
    // cada Enter digitado vira uma linha; linhas em branco viram espaço, como no texto do formulário
    ...linhasCorpo(aplicarTratamento(o.corpo ?? '', g)).map((l) => (l ? par(run(l), { alin: 'both', recuo: true, depois: 0 }) : par(run(''), { depois: 0 }))),
    par(run('______________________________________'), { alin: 'center', antes: 720, depois: 0 }),
    par(run(o.assinante ?? '', true), { alin: 'center', depois: 0 }),
    par(run(o.cargo_assinante?.trim() || 'ASPRA-MS'), { alin: 'center', depois: 0 }),
  ];
  return blocos.join('');
}

export async function baixarOficioDocx(o: Oficio) {
  const XLSX = await import('xlsx');
  const resp = await fetch('/brand/timbrado-oficio.docx');
  if (!resp.ok) throw new Error('Não foi possível carregar o papel timbrado.');
  const zip = XLSX.CFB.read(new Uint8Array(await resp.arrayBuffer()), { type: 'array' });
  const doc = XLSX.CFB.find(zip, '/word/document.xml');
  if (!doc?.content) throw new Error('Papel timbrado inválido.');
  let xml = new TextDecoder().decode(doc.content as Uint8Array);
  const ini = xml.indexOf('<w:body>') + 8;
  const fim = xml.lastIndexOf('<w:sectPr');
  xml = xml.slice(0, ini) + corpoOficio(o) + xml.slice(fim);
  const bytes = new TextEncoder().encode(xml);
  doc.content = bytes as unknown as typeof doc.content;
  doc.size = bytes.length;
  const saida = XLSX.CFB.write(zip, { fileType: 'zip', type: 'array' }) as ArrayBuffer | number[];
  const blob = new Blob([saida instanceof ArrayBuffer ? saida : new Uint8Array(saida)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `Oficio ${String(o.numero).padStart(3, '0')}-${o.ano} ASPRA-MS.docx`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
