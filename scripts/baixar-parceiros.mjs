// Baixa as artes dos parceiros publicadas no site antigo da ASPRA-MS (asprams.com.br)
// e grava versões leves em public/artes-parceiros/. Roda antes do build (prebuild).
// Se a rede falhar, segue o build sem as imagens: o card mostra o nome do parceiro.
import { mkdir, access, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = 'https://asprams.com.br/wp-content/uploads/';
// endereço completo (https://...) ou caminho dentro de wp-content/uploads do site antigo
const ARTES = {
  'colegio-resultados': 'https://s2-g1.glbimg.com/RVIWHPH5M1a87MlrIHbCdmLWQUQ=/0x0:3992x2992/984x0/smart/filters:strip_icc()/i.s3.glbimg.com/v1/AUTH_59edd422c0c84a879bd37670ae4f538a/internal_photos/bs/2021/1/y/GzVxdHTuCbFykmIBfirA/5.jpg',
  'tenis-clube': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSeFXNNS2vn0jH2MVRr5LHCN9PncGba3tYDqu4Fs1_9Kg&s=10',
  'wellhub': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS5SEY330uyDvk0KVAxC6MIauThJjOTvfJLx-2OPrm6nQ&s=10',
  'eco-park': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRyZ8ueMHUCWLESMT0V9GenP8raVjogXxGj3Fjm8Ne6-8tKmgL-knDZltnl&s=10',
  'clinica-odontologica-nacional': '2026/01/598794070_18379798639152848_7351107245927363396_n.jpg',
  'martinica': '2025/11/ASPRA-PARCEIRA-MARTINICA-site-scaled.png',
  'minha-lavanderia': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcROliHCT0ehnlx_gS8BtBkhPXq_epN1gsnudBh8mUNNIrKiSFZnb1ubR6Kw&s=10',
  'maranatha-pet-shop': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRFLA1Oy7cBQMiMD5KCLCrAnUUm_UMzRX0JQHjd4rh0tQ&s',
  // escola-amarelinha: imagem fixa no repositório (public/artes-parceiros)
  // a-banca: imagem fixa no repositório (public/artes-parceiros)
  'oticas-mais-visao': 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSfLSNii8Z1G0aSSQgvFXnHuZQaaM3fP9WKliszQfF2gQ&s=10',
};
const DEST = new URL('../public/artes-parceiros/', import.meta.url);
await mkdir(DEST, { recursive: true });

let ok = 0;
for (const [nome, caminho] of Object.entries(ARTES)) {
  const arquivo = new URL(nome + '.webp', DEST);
  try { await access(arquivo); ok++; continue; } catch { /* ainda não existe */ }
  try {
    const r = await fetch(caminho.startsWith('http') ? caminho : BASE + caminho, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 (build ASPRA-MS)' } });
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
