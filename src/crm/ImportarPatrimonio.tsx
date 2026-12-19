import { useMemo, useState } from 'react';
import { FileUp } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg } from '../lib/format';
import { inserirVarios } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';

// Importa uma lista de bens já existente (planilha, Word ou PDF) para o Patrimônio, de uma vez.
// Tudo é lido no próprio navegador; o Administrativo confere as colunas antes de gravar.

type Tabela = string[][];
const ALVOS: { id: string; label: string; chaves: RegExp }[] = [
  { id: 'codigo', label: 'Número patrimonial', chaves: /patrim|tombo|plaqueta|c[óo]d|^n[º°o.]?\s*$|n[úu]mero|^id$/i },
  { id: 'titulo', label: 'Descrição do bem *', chaves: /descri|^bem|item|material|produto|nome|especifica/i },
  { id: 'quantidade', label: 'Quantidade', chaves: /qtd|quant/i },
  { id: 'tipo', label: 'Tipo', chaves: /^tipo|categoria|classe|grupo/i },
  { id: 'local', label: 'Localização', chaves: /local|sala|setor|depend|onde/i },
  { id: 'responsavel', label: 'Responsável', chaves: /respons/i },
  { id: 'data', label: 'Data de aquisição', chaves: /data|aquisi|compra/i },
  { id: 'valor', label: 'Valor (R$)', chaves: /valor|pre[çc]o|custo|r\$/i },
  { id: 'conservacao', label: 'Conservação', chaves: /conserva|estado/i },
  { id: 'status', label: 'Situação', chaves: /situa|status/i },
  { id: 'referencia', label: 'Nota fiscal / observação', chaves: /nota|nf|refer|observ|obs/i },
];
const TIPOS = ['Móvel', 'Imóvel', 'Equipamento', 'Veículo', 'Outros'];
const CONSERVACAO = ['Bom', 'Regular', 'Necessita manutenção', 'Inservível'];
const STATUS = ['Em uso', 'Em manutenção', 'Baixado'];

const limpa = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const sem = (v: string) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function opcao(v: string, lista: string[], padrao: string) {
  const s = sem(v);
  if (!s) return padrao;
  const achou = lista.find((o) => sem(o) === s) ?? lista.find((o) => s.startsWith(sem(o).slice(0, 4)));
  if (achou) return achou;
  if (lista === CONSERVACAO) return /otimo|novo|excelente/.test(s) ? 'Bom' : /ruim|precar|manut|quebr|defeit/.test(s) ? 'Necessita manutenção' : /inserv|sucata/.test(s) ? 'Inservível' : padrao;
  if (lista === STATUS) return /baix|descart|doad/.test(s) ? 'Baixado' : /manut|conserto/.test(s) ? 'Em manutenção' : padrao;
  if (lista === TIPOS) return /computador|notebook|impressora|monitor|tv|ar.?cond|geladeira|bebedouro|eletr/.test(s) ? 'Equipamento' : /carro|moto|veic/.test(s) ? 'Veículo' : /terreno|predio|sede|sala comercial|imovel/.test(s) ? 'Imóvel' : padrao;
  return padrao;
}
function valor(v: string): number | '' {
  const s = v.replace(/[^\d,.-]/g, '');
  if (!s) return '';
  const n = s.includes(',') ? Number(s.replace(/\./g, '').replace(',', '.')) : Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : '';
}
function data(v: string): string {
  if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(v) * 86400000); return d.toISOString().slice(0, 10); }
  const m = v.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) { const a = m[3].length === 2 ? '20' + m[3] : m[3]; return `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '';
}

async function lerPlanilha(buf: ArrayBuffer): Promise<Tabela> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  // a aba com mais linhas preenchidas
  const abas = wb.SheetNames.map((n) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, raw: false, defval: '' }) as unknown[][]);
  const melhor = abas.sort((a, b) => b.length - a.length)[0] ?? [];
  return melhor.map((l) => l.map(limpa));
}

async function lerDocx(buf: ArrayBuffer): Promise<Tabela> {
  const XLSX = await import('xlsx');
  const zip = XLSX.CFB.read(new Uint8Array(buf), { type: 'array' });
  const doc = XLSX.CFB.find(zip, '/word/document.xml');
  if (!doc?.content) throw new Error('Não encontrei o conteúdo do arquivo Word.');
  const xml = new TextDecoder().decode(doc.content as Uint8Array);
  const dom = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const tabelas = [...dom.getElementsByTagNameNS(W, 'tbl')].map((tbl) => [...tbl.getElementsByTagNameNS(W, 'tr')].map((tr) => [...tr.getElementsByTagNameNS(W, 'tc')].map((tc) => limpa([...tc.getElementsByTagNameNS(W, 'p')].map((p) => [...p.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join('')).join(' ')))));
  if (!tabelas.length) throw new Error('O arquivo Word não tem tabela. A lista precisa estar em uma tabela.');
  // junta tabelas com o mesmo número de colunas (lista que continua em outra página)
  const maior = tabelas.sort((a, b) => b.length - a.length)[0];
  return tabelas.filter((t) => t[0]?.length === maior[0]?.length).flat();
}

async function lerPdf(buf: ArrayBuffer): Promise<Tabela> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  type It = { s: string; x: number; y: number };
  const linhas: It[][] = [];
  for (let p = 1; p <= Math.min(doc.numPages, 60); p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    const its = (tc.items as { str: string; transform: number[] }[]).filter((i) => i.str.trim()).map((i) => ({ s: i.str.trim(), x: i.transform[4], y: Math.round(i.transform[5]) }));
    const porY = new Map<number, It[]>();
    for (const it of its) { const k = [...porY.keys()].find((y) => Math.abs(y - it.y) <= 3) ?? it.y; porY.set(k, [...(porY.get(k) ?? []), it]); }
    [...porY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, l]) => linhas.push(l.sort((a, b) => a.x - b.x)));
  }
  if (!linhas.length) throw new Error('Este PDF é uma imagem escaneada, sem texto. Envie a planilha ou o Word, se tiver.');
  // linha de cabeçalho: a que mais casa com os nomes de coluna conhecidos
  const nota = (l: It[]) => l.filter((i) => ALVOS.some((a) => a.chaves.test(i.s))).length;
  const iCab = linhas.slice(0, 40).reduce((m, l, i, arr) => (nota(l) > nota(arr[m]) ? i : m), 0);
  const cab = linhas[iCab];
  if (cab.length < 2) return linhas.map((l) => [l.map((i) => i.s).join(' ')]);
  const inicio = cab.map((i) => i.x);
  return linhas.slice(iCab).map((l) => {
    const celulas = cab.map(() => [] as string[]);
    for (const it of l) { let c = 0; for (let k = 0; k < inicio.length; k++) if (it.x >= inicio[k] - 6) c = k; celulas[c].push(it.s); }
    return celulas.map((c) => limpa(c.join(' ')));
  });
}

export function ImportarPatrimonio({ u, existentes, onClose }: { u: UsuarioEquipe; existentes: { dados: Record<string, unknown> }[]; onClose: () => void }) {
  const [tab, setTab] = useState<Tabela | null>(null);
  const [arquivo, setArquivo] = useState('');
  const [linhaCab, setLinhaCab] = useState(0);
  const [mapa, setMapa] = useState<Record<string, number>>({});
  const [padrao, setPadrao] = useState({ local: 'Sede', tipo: 'Móvel', conservacao: 'Bom', status: 'Em uso', numerar: true });
  const [busy, setBusy] = useState('');

  const cabecalho = tab?.[linhaCab] ?? [];
  const autoMapa = (cab: string[]) => {
    const m: Record<string, number> = {};
    for (const a of ALVOS) { const i = cab.findIndex((h, k) => a.chaves.test(h) && !Object.values(m).includes(k)); if (i >= 0) m[a.id] = i; }
    return m;
  };
  const abrir = async (file: File) => {
    setBusy('Lendo o arquivo…');
    try {
      const buf = await file.arrayBuffer();
      const nome = file.name.toLowerCase();
      const t = nome.endsWith('.pdf') ? await lerPdf(buf) : nome.endsWith('.docx') ? await lerDocx(buf) : /\.(xlsx|xls|csv|ods)$/.test(nome) ? await lerPlanilha(buf) : null;
      if (!t) throw new Error('Formato não aceito. Use planilha (.xlsx, .xls, .csv), Word (.docx) ou PDF.');
      const cheias = t.filter((l) => l.some((c) => c));
      if (cheias.length < 2) throw new Error('Não encontrei linhas na lista.');
      const iCab = cheias.slice(0, 30).reduce((m, l, i, arr) => (autoMapaCount(l) > autoMapaCount(arr[m]) ? i : m), 0);
      setTab(cheias); setArquivo(file.name); setLinhaCab(iCab); setMapa(autoMapa(cheias[iCab]));
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(''); }
  };
  const autoMapaCount = (l: string[]) => l.filter((h) => ALVOS.some((a) => a.chaves.test(h))).length;

  const codigos = useMemo(() => new Set(existentes.map((r) => sem(limpa(r.dados.codigo)))), [existentes]);
  const proxNumero = useMemo(() => Math.max(0, ...existentes.map((r) => Number(String(r.dados.codigo ?? '').replace(/\D/g, '')) || 0)) + 1, [existentes]);
  const bens = useMemo(() => {
    if (!tab) return [];
    let seq = proxNumero;
    const col = (l: string[], id: string) => (mapa[id] !== undefined ? limpa(l[mapa[id]]) : '');
    return tab.slice(linhaCab + 1).map((l) => {
      const titulo = col(l, 'titulo');
      if (!titulo || /^total/i.test(titulo)) return null;
      const qtd = Number(col(l, 'quantidade').replace(',', '.')) || 1;
      let codigo = col(l, 'codigo');
      if (!codigo && padrao.numerar) codigo = String(seq++).padStart(4, '0');
      const v = valor(col(l, 'valor'));
      return {
        codigo, titulo: qtd > 1 ? `${titulo} (${qtd} un.)` : titulo,
        tipo: opcao(col(l, 'tipo') || titulo, TIPOS, padrao.tipo), local: col(l, 'local') || padrao.local,
        responsavel: col(l, 'responsavel'), data: data(col(l, 'data')), valor: v,
        conservacao: opcao(col(l, 'conservacao'), CONSERVACAO, padrao.conservacao), status: opcao(col(l, 'status'), STATUS, padrao.status),
        referencia: [col(l, 'referencia'), `Importado de ${arquivo}`].filter(Boolean).join(' · '), foto: '',
      };
    }).filter((b): b is NonNullable<typeof b> => !!b);
  }, [tab, linhaCab, mapa, padrao, arquivo, proxNumero]);
  const repetidos = bens.filter((b) => b.codigo && codigos.has(sem(b.codigo)));
  const novos = bens.filter((b) => !(b.codigo && codigos.has(sem(b.codigo))) && b.codigo);
  const semCodigo = bens.filter((b) => !b.codigo).length;

  const importar = async () => {
    if (!novos.length) return flash('Nada para incluir.', true);
    if (!confirm(`Incluir ${novos.length} bem(ns) no Patrimônio?${repetidos.length ? ` ${repetidos.length} já existem (mesmo número) e serão ignorados.` : ''}`)) return;
    setBusy('Gravando…');
    try {
      const n = await inserirVarios('crm_operacoes', novos.map((b) => ({ ferramenta: 'patrimonio', dados: { ...b, valor: b.valor === '' ? undefined : b.valor, data: b.data || undefined } })), u.nome, (k) => setBusy(`Gravando… ${k} de ${novos.length}`));
      flash(`${n} bem(ns) incluído(s) no Patrimônio.`);
      onClose();
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(''); }
  };

  return (
    <Modal titulo="Importar lista de bens" onClose={() => !busy && onClose()} base={tab ? <><button className="btn" onClick={() => setTab(null)} disabled={!!busy}>Outro arquivo</button><button className="btn primario" onClick={importar} disabled={!!busy || !novos.length}>{busy || `Incluir ${novos.length} bem(ns)`}</button></> : undefined}>
      {!tab ? (
        <div className="grade">
          <p className="muted peq-txt" style={{ margin: 0 }}>Envie a lista de bens que vocês já têm: <b>planilha</b> (.xlsx, .xls, .csv), <b>Word</b> (.docx, com a lista em tabela) ou <b>PDF</b> (gerado no computador). O sistema identifica as colunas; você confere antes de gravar.</p>
          {busy ? <div className="bloco" style={{ textAlign: 'center' }}>{busy}</div> : <label className="btn primario" style={{ justifySelf: 'start' }}><FileUp size={16} /> Escolher arquivo<input type="file" hidden accept=".xlsx,.xls,.csv,.ods,.docx,.pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void abrir(f); }} /></label>}
        </div>
      ) : (
        <div className="grade">
          <small className="muted">{arquivo} · {tab.length} linhas lidas</small>
          <Campo label="Linha do cabeçalho"><select value={linhaCab} onChange={(e) => { const i = Number(e.target.value); setLinhaCab(i); setMapa(autoMapa(tab[i])); }}>{tab.slice(0, 30).map((l, i) => <option key={i} value={i}>{i + 1}: {l.filter(Boolean).join(' | ').slice(0, 80)}</option>)}</select></Campo>
          <b className="peq-txt">Qual coluna é cada informação</b>
          <div className="grade g2">
            {ALVOS.map((a) => (
              <Campo key={a.id} label={a.label}><select value={mapa[a.id] ?? ''} onChange={(e) => setMapa((m) => { const n = { ...m }; if (e.target.value === '') delete n[a.id]; else n[a.id] = Number(e.target.value); return n; })}><option value="">— não tem —</option>{cabecalho.map((h, i) => <option key={i} value={i}>{h || `Coluna ${i + 1}`}</option>)}</select></Campo>
            ))}
          </div>
          <b className="peq-txt">Quando a lista não informar</b>
          <div className="grade g2">
            <Campo label="Localização"><input value={padrao.local} onChange={(e) => setPadrao({ ...padrao, local: e.target.value })} /></Campo>
            <Campo label="Tipo"><select value={padrao.tipo} onChange={(e) => setPadrao({ ...padrao, tipo: e.target.value })}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></Campo>
            <Campo label="Conservação"><select value={padrao.conservacao} onChange={(e) => setPadrao({ ...padrao, conservacao: e.target.value })}>{CONSERVACAO.map((t) => <option key={t}>{t}</option>)}</select></Campo>
            <Campo label="Situação"><select value={padrao.status} onChange={(e) => setPadrao({ ...padrao, status: e.target.value })}>{STATUS.map((t) => <option key={t}>{t}</option>)}</select></Campo>
          </div>
          <label className="check"><input type="checkbox" checked={padrao.numerar} onChange={(e) => setPadrao({ ...padrao, numerar: e.target.checked })} /><span>Bens sem número patrimonial: numerar automaticamente a partir de {String(proxNumero).padStart(4, '0')}</span></label>
          <div className="peq-txt"><span className="tag verde">{novos.length} para incluir</span> {repetidos.length > 0 && <span className="tag laranja">{repetidos.length} já cadastrados (ignorados)</span>} {semCodigo > 0 && <span className="tag vermelho">{semCodigo} sem número (ignorados)</span>}</div>
          <div style={{ overflowX: 'auto' }}>
            <table className="tabela"><thead><tr><th>Nº</th><th>Descrição</th><th>Tipo</th><th>Local</th><th>Valor</th><th>Conservação</th></tr></thead>
              <tbody>{bens.slice(0, 8).map((b, i) => <tr key={i}><td>{b.codigo || '—'}</td><td>{b.titulo}</td><td>{b.tipo}</td><td>{b.local}</td><td>{b.valor === '' ? '—' : b.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td><td>{b.conservacao}</td></tr>)}</tbody>
            </table>
            {bens.length > 8 && <small className="muted">… e mais {bens.length - 8}</small>}
          </div>
        </div>
      )}
    </Modal>
  );
}
