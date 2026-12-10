// Baixa as artes dos parceiros publicadas no site antigo da ASPRA-MS (asprams.com.br)
// e grava versões leves em public/artes-parceiros/. Roda antes do build (prebuild).
// Se a rede falhar, segue o build sem as imagens: o card mostra o nome do parceiro.
import { mkdir, access, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = 'https://asprams.com.br/wp-content/uploads/';
const ARTES = {
  'colegio-resultados': '2025/11/PARCEIRO-COLEGIO-RESULTADOS-2-1-scaled.png',
  'tenis-clube': '2026/04/PROMOCAO-PRACAS-PMMS-FEED.png',
  'clinica-odontologica-nacional': '2026/01/598794070_18379798639152848_7351107245927363396_n.jpg',
  'martinica': '2025/11/ASPRA-PARCEIRA-MARTINICA-site-scaled.png',
  'minha-lavanderia': '2025/11/PARCEIRO-MINHA-LAVANDERIA-scaled.png',
  'maranatha-pet-shop': '2025/11/maranatha.jpeg',
  'escola-amarelinha': '2025/11/yellow.jpeg',
  'a-banca': '2025/11/abanca.jpeg',
  'oticas-mais-visao': '2025/11/otica.jpeg',
};
const DEST = new URL('../public/artes-parceiros/', import.meta.url);
await mkdir(DEST, { recursive: true });

let ok = 0;
for (const [nome, caminho] of Object.entries(ARTES)) {
  const arquivo = new URL(nome + '.webp', DEST);
  try { await access(arquivo); ok++; continue; } catch { /* ainda não existe */ }
  try {
    const r = await fetch(BASE + caminho, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = Buffer.from(await r.arrayBuffer());
    const webp = await sharp(buf).resize({ width: 720, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    await writeFile(arquivo, webp);
    ok++;
    console.log('[parceiros] ok', nome, Math.round(webp.length / 1024) + ' KB');
  } catch (e) {
    console.warn('[parceiros] não baixou', nome, '-', e.message);
  }
}
console.log(`[parceiros] ${ok}/${Object.keys(ARTES).length} artes disponíveis`);
