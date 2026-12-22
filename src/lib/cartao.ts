// Desenha o Cartão de Sócio ASPRA-MS (frente e verso) no modelo aprovado pelo Rodrigo em 22/12/2026,
// em canvas, para mostrar no celular, baixar e compartilhar. Tamanho de cartão de crédito (1,586:1).
// O fundo pronto fica em public/brand/cartao-frente.webp e cartao-verso.webp (sem dados); aqui entram só os dados.
import QRCode from 'qrcode';
import { SITE_URL } from './config';
import { loadImage } from './social';
import type { Associado } from './types';

export const CW = 2024;
export const CH = 1276;
/** Moldura da foto (largura / altura). Fotos salvas em outra proporção são recortadas pelo centro. */
export const FOTO_W = 496;
export const FOTO_H = 664;

const PRETO = '#07140f';
const F = 'Montserrat, "Segoe UI", Arial, sans-serif';
/** Posições dos dados no verso. */
const X = 664;
const FOTO = { x: 92, y: 316, r: 16 };
const QR = { x: 1560, y: 556, lado: 368 };

export const linkValidacao = (a: Pick<Associado, 'token_carteirinha' | 'id'>) =>
  `${SITE_URL}#/validar/${a.token_carteirinha ?? a.id}`;

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function preparar(canvas: HTMLCanvasElement) {
  canvas.width = CW;
  canvas.height = CH;
  return canvas.getContext('2d')!;
}

export async function desenharFrente(canvas: HTMLCanvasElement) {
  const fundo = await loadImage('/brand/cartao-frente.webp');
  preparar(canvas).drawImage(fundo, 0, 0, CW, CH);
}

export async function desenharVerso(canvas: HTMLCanvasElement, a: Associado) {
  const [fundo, foto, qr] = await Promise.all([
    loadImage('/brand/cartao-verso.webp'),
    a.foto ? loadImage(a.foto).catch(() => null) : Promise.resolve(null),
    QRCode.toDataURL(linkValidacao(a), { margin: 0, width: QR.lado * 2, errorCorrectionLevel: 'M' }).then(loadImage),
    Promise.all([700, 800].map((p) => document.fonts?.load(`${p} 60px Montserrat`))).catch(() => undefined),
  ]);
  const ctx = preparar(canvas);
  ctx.drawImage(fundo, 0, 0, CW, CH);

  // foto na moldura arredondada
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(FOTO.x, FOTO.y, FOTO_W, FOTO_H, FOTO.r);
  ctx.clip();
  if (foto) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(FOTO.x, FOTO.y, FOTO_W, FOTO_H);
    cover(ctx, foto, FOTO.x, FOTO.y, FOTO_W, FOTO_H);
  } else semFoto(ctx);
  ctx.restore();
  ctx.strokeStyle = '#c5d0cc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(FOTO.x - 2, FOTO.y - 2, FOTO_W + 4, FOTO_H + 4, FOTO.r + 2);
  ctx.stroke();

  ctx.fillStyle = PRETO;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const n = layoutNome(ctx, nomeBonito(a.nome));
  ctx.font = `800 ${n.tam}px ${F}`;
  n.linhas.forEach((l, i) => ctx.fillText(l, X, (n.linhas.length > 1 ? 438 : 456) + i * n.alt));

  ctx.font = `700 60px ${F}`;
  ctx.fillText(a.nascimento ? a.nascimento.slice(0, 10).split('-').reverse().join('/') : '—', X, 709);
  const numero = a.numero_carteirinha || 'A definir';
  for (let t = 60; t > 30 && ctx.measureText(numero).width > 390; t -= 2) ctx.font = `700 ${t}px ${F}`;
  ctx.fillText(numero, 1070, 709);

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, QR.x, QR.y, QR.lado, QR.lado);
  ctx.imageSmoothingEnabled = true;
}

function semFoto(ctx: CanvasRenderingContext2D) {
  const cx = FOTO.x + FOTO_W / 2;
  ctx.fillStyle = '#eef3f0';
  ctx.fillRect(FOTO.x, FOTO.y, FOTO_W, FOTO_H);
  ctx.fillStyle = '#a9bab1';
  ctx.beginPath();
  ctx.arc(cx, FOTO.y + 220, 104, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, FOTO.y + FOTO_H, 212, 280, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#33443b';
  ctx.font = `700 34px ${F}`;
  ctx.textAlign = 'center';
  ctx.fillText('Envie sua foto', cx, FOTO.y + 560);
}

/** O cadastro guarda o nome em maiúsculas; no cartão aparece como no modelo: "Maria de Souza". */
export const nomeBonito = (nome: string) =>
  nome.replace(/\s+/g, ' ').trim().toLocaleLowerCase('pt-BR').split(' ')
    .map((p, i) => (i && /^(d[aeo]s?|e|du|del|della|di|von|van)$/.test(p) ? p : p.replace(/(^|[-'’])(\p{L})/gu, (_, s: string, l: string) => s + l.toLocaleUpperCase('pt-BR'))))
    .map((p) => (/^(ii|iii|iv)$/i.test(p) ? p.toUpperCase() : p)).join(' ');

/** Nome completo, sem abreviar: uma linha grande; se não couber, duas linhas equilibradas, reduzindo só o necessário. */
export function layoutNome(ctx: CanvasRenderingContext2D, nome: string, max = 1270) {
  const largura = (t: string) => ctx.measureText(t).width;
  for (let tam = 73; tam >= 58; tam--) {
    ctx.font = `800 ${tam}px ${F}`;
    if (largura(nome) <= max) return { tam, linhas: [nome], alt: 0 };
  }
  const p = nome.split(' ');
  for (let tam = 56; tam > 18; tam--) {
    ctx.font = `800 ${tam}px ${F}`;
    let melhor: string[] | null = null;
    let menor = Infinity;
    for (let i = 1; i < p.length; i++) {
      const l = [p.slice(0, i).join(' '), p.slice(i).join(' ')];
      const m = Math.max(...l.map(largura));
      if (m <= max && m < menor) { menor = m; melhor = l; }
    }
    if (melhor) return { tam, linhas: melhor, alt: Math.round(tam * 1.14) };
    if (largura(nome) <= max) return { tam, linhas: [nome], alt: 0 };
  }
  return { tam: 18, linhas: [nome], alt: 0 };
}

/** Gera uma imagem única com frente em cima e verso embaixo (para baixar/compartilhar). */
export async function cartaoCompleto(a: Associado): Promise<Blob> {
  const f = document.createElement('canvas');
  const v = document.createElement('canvas');
  await Promise.all([desenharFrente(f), desenharVerso(v, a)]);
  const c = document.createElement('canvas');
  const gap = 60;
  c.width = CW;
  c.height = CH * 2 + gap;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(f, 0, 0);
  ctx.drawImage(v, 0, CH + gap);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar o cartão'))), 'image/png'));
}
