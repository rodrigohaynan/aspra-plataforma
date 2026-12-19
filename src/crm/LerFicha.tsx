import { useState } from 'react';
import { ScanText } from 'lucide-react';
import { Modal, flash } from '../components/ui';
import { errMsg } from '../lib/format';
import { uploadFicha } from '../lib/store';
import type { Associado } from '../lib/types';
import { lerCampos } from '../lib/fichaInclusao';

// Leitura da "Ficha de inclusão no quadro de sócios" (foto ou PDF), feita no próprio aparelho:
// PDF digital → texto do PDF; foto ou PDF escaneado → OCR (Tesseract, gratuito). A Secretaria confere antes de salvar.

async function textoDoPdf(file: File, progresso: (p: string) => void): Promise<{ texto: string; imagem?: HTMLCanvasElement }> {
  const pdfjs = await import('pdfjs-dist');
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pag = await doc.getPage(1);
  const tc = await pag.getTextContent();
  let texto = '';
  let y: number | null = null;
  for (const it of tc.items as { str: string; transform: number[]; hasEOL?: boolean }[]) {
    if (y !== null && Math.abs(it.transform[5] - y) > 4) texto += '\n';
    texto += it.str + ' ';
    y = it.transform[5];
  }
  // PDF com texto digitado (preenchido no computador): já basta.
  if (texto.replace(/\s/g, '').length > 600) return { texto };
  progresso('Convertendo o PDF em imagem…');
  const vp = pag.getViewport({ scale: 2.5 });
  const c = document.createElement('canvas');
  c.width = vp.width; c.height = vp.height;
  await pag.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise;
  return { texto: '', imagem: c };
}

async function ocr(img: HTMLCanvasElement | File, progresso: (p: string) => void) {
  const { createWorker } = await import('tesseract.js');
  const w = await createWorker('por', 1, { workerPath: '/tesseract/worker.min.js', corePath: '/tesseract/core', langPath: '/tesseract/lang', gzip: true, logger: (m: { status: string; progress: number }) => progresso(m.status === 'recognizing text' ? `Lendo a ficha… ${Math.round(m.progress * 100)}%` : 'Preparando a leitura…') });
  try { return (await w.recognize(img)).data.text; } finally { await w.terminate(); }
}

async function guardarFicha(file: File): Promise<string> {
  if (file.type === 'application/pdf') return uploadFicha(file);
  // Foto: guarda em JPEG reduzido (até 1600 px) na pasta privada das fichas.
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const escala = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao preparar a foto.'))), 'image/jpeg', 0.82));
  return uploadFicha(new File([blob], 'ficha.jpg', { type: 'image/jpeg' }));
}

/** Botão + janela: lê a ficha e devolve os dados para a Secretaria conferir no cadastro. */
export function LerFicha({ onPronto }: { onPronto: (a: Partial<Associado>) => void }) {
  const [aberto, setAberto] = useState(false);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const ler = async (file: File) => {
    setBusy(true); setStatus('Abrindo o arquivo…');
    try {
      let texto = '';
      if (file.type === 'application/pdf') {
        const r = await textoDoPdf(file, setStatus);
        texto = r.imagem ? await ocr(r.imagem, setStatus) : r.texto;
      } else if (file.type.startsWith('image/')) {
        texto = await ocr(file, setStatus);
      } else throw new Error('Envie uma foto ou um PDF da ficha.');
      setStatus('Guardando a ficha…');
      const ficha = await guardarFicha(file);
      const { campos, extras } = lerCampos(texto);
      const achou = Object.values(campos).filter(Boolean).length;
      flash(achou >= 3 ? `Li ${achou} campos da ficha. Confira tudo antes de salvar.` : 'Não consegui ler bem a ficha (letra à mão ou foto torta). A ficha foi anexada: preencha os dados olhando nela.', achou < 3);
      onPronto({ ...Object.fromEntries(Object.entries(campos).filter(([, x]) => x !== undefined)), ficha_filiacao: ficha, observacoes: extras.length ? 'Da ficha: ' + extras.join(' · ') : undefined });
      setAberto(false);
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); setStatus(''); }
  };
  return (
    <>
      <button className="btn" onClick={() => setAberto(true)}><ScanText size={16} /> Ler ficha</button>
      {aberto && (
        <Modal titulo="Incluir pela ficha" onClose={() => !busy && setAberto(false)}>
          <div className="grade">
            <p className="muted peq-txt" style={{ margin: 0 }}>Tire uma foto da <b>Ficha de inclusão no quadro de sócios</b> (reta, inteira e com boa luz) ou envie o PDF. O sistema preenche o cadastro e anexa a ficha; a Secretaria confere e salva. Letra de mão pode sair com erros.</p>
            {busy ? <div className="bloco" style={{ textAlign: 'center' }}>{status || 'Processando…'}</div> : (
              <div className="linha" style={{ gap: 8, flexWrap: 'wrap' }}>
                <label className="btn primario">Tirar foto<input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ler(f); }} /></label>
                <label className="btn">Escolher foto ou PDF<input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ler(f); }} /></label>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
