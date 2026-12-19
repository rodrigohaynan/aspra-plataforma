// Copia o OCR (Tesseract) para public/tesseract, servido pelo próprio site: sem depender de CDN externo.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
const dst = 'public/tesseract';
mkdirSync(`${dst}/core`, { recursive: true });
mkdirSync(`${dst}/lang`, { recursive: true });
cpSync('node_modules/tesseract.js/dist/worker.min.js', `${dst}/worker.min.js`);
for (const f of readdirSync('node_modules/tesseract.js-core')) if (/-lstm\.wasm\.js$/.test(f)) cpSync(`node_modules/tesseract.js-core/${f}`, `${dst}/core/${f}`);
cpSync('node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', `${dst}/lang/por.traineddata.gz`);
console.log('[ocr] Tesseract copiado para', dst);
