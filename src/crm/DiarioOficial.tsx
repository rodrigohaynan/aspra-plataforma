import { useState } from 'react';
import { ExternalLink, FileSearch } from 'lucide-react';
import { flash, Vazio } from '../components/ui';
import { procurarAssociados, type Citacao } from '../lib/diarioOficial';
import { errMsg } from '../lib/format';
import { list } from '../lib/store';
import type { Associado } from '../lib/types';
import { Barra } from './Layout';

async function textoDasPaginas(file: File, progresso: (s: string) => void): Promise<string[]> {
  if (await file.slice(0, 5).text() !== '%PDF-') throw new Error('Escolha o arquivo PDF do Diário Oficial.');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const paginas: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      if (n % 5 === 1) progresso(`Lendo página ${n} de ${doc.numPages}…`);
      const pag = await doc.getPage(n);
      const { items } = await pag.getTextContent();
      paginas.push((items as { str?: string; hasEOL?: boolean }[]).map((i) => (i.str ?? '') + (i.hasEOL ? '\n' : '')).join(''));
      pag.cleanup();
    }
    return paginas;
  } finally { await doc.destroy(); }
}

/** Confere o PDF do dia com o cadastro. O arquivo é lido no aparelho e nada é enviado nem guardado. */
export function DiarioOficial() {
  const [andamento, setAndamento] = useState('');
  const [r, setR] = useState<{ arquivo: string; paginas: number; semTexto: number; citacoes: Citacao[] } | null>(null);
  const ler = async (file: File) => {
    setR(null); setAndamento('Abrindo o arquivo…');
    try {
      const [paginas, associados] = await Promise.all([textoDasPaginas(file, setAndamento), list<Associado>('associados')]);
      const semTexto = paginas.filter((p) => p.trim().length < 30).length;
      if (semTexto === paginas.length) throw new Error('Este PDF é uma imagem, sem texto para procurar. Baixe a versão original do Diário Oficial.');
      setAndamento('Procurando os associados…');
      await new Promise((ok) => setTimeout(ok, 30));
      setR({ arquivo: file.name, paginas: paginas.length, semTexto, citacoes: procurarAssociados(paginas, associados) });
    } catch (e) { flash(errMsg(e), true); } finally { setAndamento(''); }
  };
  const pessoas = new Set(r?.citacoes.map((c) => c.associado.id)).size;
  return (
    <>
      <Barra titulo="Diário Oficial" sub="Escolha o PDF do dia e veja quais associados foram citados.">
        <label className={'btn primario' + (andamento ? ' desabilitado' : '')}><FileSearch size={16} /> {andamento ? 'Lendo…' : 'Escolher PDF'}<input type="file" accept="application/pdf" hidden disabled={!!andamento} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ler(f); }} /></label>
        <a className="btn" href="https://www.spdo.ms.gov.br" target="_blank" rel="noreferrer">Abrir o Diário Oficial <ExternalLink size={14} /></a>
      </Barra>
      <div className="bloco">
        {andamento ? <Vazio><span role="status">{andamento}</span></Vazio> : !r ? <Vazio>Baixe o PDF no site do Diário Oficial e escolha o arquivo aqui.</Vazio> : (
          <>
            <p style={{ marginTop: 0 }}><b>{pessoas ? `${pessoas} associado(s) citado(s)` : 'Nenhum associado citado'}</b><br /><small className="muted">{r.arquivo} · {r.paginas} página(s)</small></p>
            {r.semTexto > 0 && <p className="erro">{r.semTexto} página(s) são imagem e não puderam ser lidas.</p>}
            <ul className="aa-lista">
              {r.citacoes.map((c, i) => (
                <li key={i}>
                  <span><b>{c.associado.nome}</b><small className="muted">{[c.associado.graduacao, c.associado.unidade].filter(Boolean).join(' · ')}</small></span>
                  <span className="aa-lista-lado"><span className="tag">Página {c.pagina}</span><span className={'tag ' + (c.matricula ? 'verde' : 'ouro')}>{c.matricula ? 'Matrícula confere' : 'Só o nome confere'}</span></span>
                  <p className="do-trecho">…{c.antes}<mark>{c.nome}</mark>{c.depois}…</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p className="muted peq-txt">O arquivo é lido neste aparelho e não fica guardado. Quando só o nome confere, pode ser outra pessoa com o mesmo nome: leia o trecho antes de avisar o associado.</p>
    </>
  );
}
