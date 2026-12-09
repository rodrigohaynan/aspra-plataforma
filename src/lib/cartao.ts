// Desenha o Cartão de Sócio ASPRA-MS (frente e verso) no mesmo layout do cartão oficial,
// em canvas, para mostrar no celular, baixar e compartilhar. Tamanho de cartão de crédito (1,586:1).
import QRCode from 'qrcode';
import { BRASAO_ARTE, SITE_URL } from './config';
import { loadImage } from './social';
import type { Associado } from './types';

export const CW = 2024;
export const CH = 1276;
/** Proporção da moldura da foto no verso (largura / altura). */
export const FOTO_W = 584;
export const FOTO_H = 759;

const AZUL = '#45aaed';
const VERDE = '#2ea65a';
const OURO = '#f3d35b';
const VERMELHO = '#ff3b3b';
const F = 'Montserrat, "Segoe UI", Arial, sans-serif';

export const linkValidacao = (a: Pick<Associado, 'token_carteirinha' | 'id'>) =>
  `${SITE_URL}#/validar/${a.token_carteirinha ?? a.id}`;

function espacado(ctx: CanvasRenderingContext2D, txt: string, x: number, y: number, esp: number, alinhar: 'left' | 'center' | 'right' = 'left') {
  const chars = [...txt];
  const larg = chars.reduce((s, c) => s + ctx.measureText(c).width + esp, -esp);
  let cx = alinhar === 'left' ? x : alinhar === 'center' ? x - larg / 2 : x - larg;
  ctx.textAlign = 'left';
  for (const c of chars) {
    ctx.fillText(c, cx, y);
    cx += ctx.measureText(c).width + esp;
  }
  return larg;
}

function faixa(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, cor: string, w = 46) {
  ctx.strokeStyle = cor;
  ctx.lineWidth = w;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function poligono(ctx: CanvasRenderingContext2D, pts: number[][], cor: string) {
  ctx.fillStyle = cor;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

async function fontes() {
  await Promise.all([
    document.fonts?.load(`900 100px Montserrat`),
    document.fonts?.load(`400 40px Montserrat`),
  ]).catch(() => undefined);
}

export async function desenharFrente(canvas: HTMLCanvasElement) {
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext('2d')!;
  await fontes();
  const [fundo, brasao] = await Promise.all([loadImage('brand/cartao-fundo.jpg'), loadImage(BRASAO_ARTE)]);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CW, CH);
  cover(ctx, fundo, 0, 0, CW, 1090);
  ctx.fillStyle = 'rgba(0,0,0,0.62)';
  ctx.fillRect(0, 0, CW, 1090);
  const g = ctx.createLinearGradient(0, 900, 0, 1090);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 900, CW, 190);

  poligono(ctx, [[0, 0], [362, 0], [0, 356]], VERDE);
  poligono(ctx, [[CW, 400], [CW, CH], [1145, CH]], AZUL);

  faixa(ctx, 0, 1290, 175, 1115, '#fff');
  faixa(ctx, 160, 1300, 400, 1060, VERDE);
  faixa(ctx, 450, 1185, 605, 1030, '#fff');
  faixa(ctx, 590, 1230, 800, 1020, AZUL);
  faixa(ctx, 495, 1300, 560, 1235, AZUL);
  faixa(ctx, 700, 1290, 820, 1170, '#fff');

  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `900 118px ${F}`;
  ctx.textAlign = 'left';
  ctx.fillText('ASPRA-MS', 64, 500);

  ctx.strokeStyle = OURO;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(72, 544, 752, 130, 30);
  ctx.stroke();
  ctx.font = `400 58px ${F}`;
  espacado(ctx, 'CARTÃO DE SÓCIO', 448, 630, 10, 'center');

  const bw = 430;
  const bh = (brasao.height / brasao.width) * bw;
  ctx.drawImage(brasao, 1560, 1250 - bh, bw, bh);
}

export async function desenharVerso(canvas: HTMLCanvasElement, a: Associado) {
  canvas.width = CW;
  canvas.height = CH;
  const ctx = canvas.getContext('2d')!;
  await fontes();
  const [brasao, foto, qr] = await Promise.all([
    loadImage(BRASAO_ARTE),
    a.foto ? loadImage(a.foto).catch(() => null) : Promise.resolve(null),
    QRCode.toDataURL(linkValidacao(a), { margin: 1, width: 600, errorCorrectionLevel: 'M' }).then(loadImage),
  ]);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CW, CH);
  poligono(ctx, [[0, 0], [1015, 0], [0, 1010]], AZUL);

  // faixas atrás do brasão
  faixa(ctx, -10, 1150, 75, 1065, '#fff');
  faixa(ctx, 0, 1290, 160, 1130, VERDE);
  faixa(ctx, 400, 1040, 510, 950, '#fff');
  faixa(ctx, 490, 1160, 705, 945, AZUL);
  faixa(ctx, 340, 1290, 465, 1165, AZUL);
  faixa(ctx, 595, 1240, 725, 1110, '#fff');

  // foto
  const fx = 133;
  const fy = 127;
  ctx.fillStyle = '#fff';
  ctx.fillRect(fx, fy, FOTO_W, FOTO_H);
  if (foto) ctx.drawImage(foto, fx, fy, FOTO_W, FOTO_H);
  else {
    ctx.fillStyle = '#e6ebe8';
    ctx.fillRect(fx, fy, FOTO_W, FOTO_H);
    ctx.fillStyle = '#9aa7a0';
    ctx.beginPath();
    ctx.arc(fx + FOTO_W / 2, fy + 290, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(fx + FOTO_W / 2, fy + FOTO_H, 250, 300, 0, Math.PI, 0);
    ctx.fill();
    ctx.font = `600 34px ${F}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5f6f66';
    ctx.fillText('Envie sua foto', fx + FOTO_W / 2, fy + 520);
  }

  const bw = 330;
  const bh = (brasao.height / brasao.width) * bw;
  ctx.drawImage(brasao, 110, 1250 - bh, bw, bh);

  ctx.fillStyle = '#fff';
  ctx.font = `900 94px ${F}`;
  ctx.textAlign = 'center';
  ctx.fillText('ASSOCIADO ASPRA-MS', 1385, 222);

  // quadro branco com os dados
  ctx.fillStyle = '#fff';
  ctx.fillRect(855, 312, 1060, 380);
  ctx.fillStyle = '#000';
  ctx.fillRect(855, 564, 1060, 2);
  ctx.fillStyle = '#111';
  const nome = `NOME: ${a.nome.toUpperCase()}`;
  let tam = 44;
  let esp = 6;
  for (; tam > 24; tam -= 2, esp = Math.max(1, esp - 0.6)) {
    ctx.font = `400 ${tam}px ${F}`;
    const larg = [...nome].reduce((s, c) => s + ctx.measureText(c).width + esp, 0);
    if (larg <= 1020) break;
  }
  espacado(ctx, nome, 874, 388, esp);
  ctx.font = `400 44px ${F}`;
  const nasc = a.nascimento ? a.nascimento.split('-').reverse().join('/') : '—';
  espacado(ctx, `DATA NASC.: ${nasc}`, 874, 518, 6);
  ctx.font = `400 31px ${F}`;
  espacado(ctx, 'VÁLIDO ENQUANTO O QR CODE', 874, 620, 4);
  espacado(ctx, 'INDICAR SÓCIO ATIVO', 874, 664, 4);

  // QR Code de verificação
  ctx.fillStyle = '#fff';
  ctx.fillRect(1612, 718, 303, 303);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qr, 1622, 728, 283, 283);
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = '#fff';
  ctx.font = `400 56px ${F}`;
  espacado(ctx, 'VERIFICAÇÃO', 1330, 890, 9, 'center');
  ctx.font = `400 24px ${F}`;
  ctx.fillStyle = '#9fb3a8';
  espacado(ctx, `Nº ${a.numero_carteirinha ?? ''}`, 1330, 945, 4, 'center');

  ctx.fillStyle = VERMELHO;
  ctx.font = `400 37px ${F}`;
  espacado(ctx, 'Concede ao associado acesso total aos', 1915, 1078, 5.5, 'right');
  espacado(ctx, 'descontos e vantagens das empresas parceiras', 1915, 1128, 5.5, 'right');
  ctx.fillStyle = '#fff';
  espacado(ctx, 'Saiba mais em: www.asprams.com.br', 1920, 1203, 5, 'right');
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
