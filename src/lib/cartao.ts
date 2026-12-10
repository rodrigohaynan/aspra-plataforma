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
    document.fonts?.load(`600 40px Montserrat`),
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

  // quadro branco com os dados (mesma posição e tamanho do cartão oficial)
  quadroDados(ctx, a);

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

/* ---------- quadro branco de identificação ----------
   Rótulo e valor em linhas separadas. O nome ocupa até 2 linhas com fonte padrão;
   só nomes excepcionais reduzem a fonte (até um mínimo legível). Nada é abreviado ou cortado. */
const Q = { x: 855, y: 312, w: 1060, h: 380, pad: 24 };
const larguraEsp = (ctx: CanvasRenderingContext2D, t: string, esp: number) => [...t].reduce((s, c) => s + ctx.measureText(c).width + esp, -esp);

/** Quebra o texto em linhas que cabem na largura (por palavras; palavra gigante quebra por letras). */
function quebrar(ctx: CanvasRenderingContext2D, texto: string, max: number, esp: number): string[] {
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of texto.split(/\s+/).filter(Boolean)) {
    const tentativa = atual ? atual + ' ' + palavra : palavra;
    if (larguraEsp(ctx, tentativa, esp) <= max) { atual = tentativa; continue; }
    if (atual) linhas.push(atual);
    atual = palavra;
    while (larguraEsp(ctx, atual, esp) > max) {
      let i = atual.length - 1;
      while (i > 1 && larguraEsp(ctx, atual.slice(0, i), esp) > max) i--;
      linhas.push(atual.slice(0, i));
      atual = atual.slice(i);
    }
  }
  if (atual) linhas.push(atual);
  return linhas;
}

/** Divide o nome em 2 linhas de largura parecida (como "LIENE CRISTINA DE OLIVEIRA / RODRIGUES MOREIRA"). */
function equilibrar(ctx: CanvasRenderingContext2D, texto: string, max: number, esp: number): string[] | null {
  const p = texto.split(/\s+/).filter(Boolean);
  let melhor: string[] | null = null;
  let menor = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' ');
    const b = p.slice(i).join(' ');
    const m = Math.max(larguraEsp(ctx, a, esp), larguraEsp(ctx, b, esp));
    if (m <= max && m < menor) { menor = m; melhor = [a, b]; }
  }
  return melhor;
}

/** Escolhe o tamanho do nome: 40 px em até 2 linhas; se não couber, reduz até 26 px; no limite, 3 linhas. */
export function layoutNome(ctx: CanvasRenderingContext2D, nome: string, max = Q.w - Q.pad * 2) {
  for (let tam = 40; tam >= 26; tam -= 1) {
    const esp = tam >= 36 ? 2 : 1;
    ctx.font = `600 ${tam}px ${F}`;
    const linhas = quebrar(ctx, nome, max, esp);
    if (linhas.length <= 2) return { tam, esp, linhas: linhas.length === 2 ? equilibrar(ctx, nome, max, esp) ?? linhas : linhas, alt: Math.round(tam * 1.22) };
  }
  for (let tam = 26; tam >= 20; tam -= 1) {
    ctx.font = `600 ${tam}px ${F}`;
    const linhas = quebrar(ctx, nome, max, 1);
    if (linhas.length <= 3) return { tam, esp: 1, linhas, alt: Math.round(tam * 1.18) };
  }
  ctx.font = `600 20px ${F}`;
  return { tam: 20, esp: 0, linhas: quebrar(ctx, nome, max, 0), alt: 23 };
}

function quadroDados(ctx: CanvasRenderingContext2D, a: Associado) {
  const x = Q.x + Q.pad;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  ctx.fillRect(Q.x, Q.y, Q.w, Q.h);

  // NOME (rótulo) + nome completo em área fixa de 2 linhas
  ctx.fillStyle = '#5d6b63';
  ctx.font = `600 23px ${F}`;
  espacado(ctx, 'NOME', x, Q.y + 44, 4);
  const n = layoutNome(ctx, a.nome.toUpperCase().replace(/\s+/g, ' ').trim());
  const areaNome = { topo: Q.y + 60, altura: 104 }; // espaço reservado para 2 linhas de 40 px
  const blocoAlt = n.linhas.length * n.alt;
  let y = areaNome.topo + Math.max(0, (areaNome.altura - blocoAlt) / 2) + n.tam * 0.86;
  if (n.linhas.length === 1) y = areaNome.topo + n.tam * 0.86 + 4; // nome curto fica no alto, alinhado ao rótulo
  ctx.fillStyle = '#111';
  ctx.font = `600 ${n.tam}px ${F}`;
  for (const l of n.linhas) { espacado(ctx, l, x, y, n.esp); y += n.alt; }

  // DATA DE NASCIMENTO
  ctx.fillStyle = '#5d6b63';
  ctx.font = `600 23px ${F}`;
  espacado(ctx, 'DATA DE NASCIMENTO', x, Q.y + 202, 4);
  ctx.fillStyle = '#111';
  ctx.font = `600 38px ${F}`;
  espacado(ctx, a.nascimento ? a.nascimento.split('-').reverse().join('/') : '—', x, Q.y + 246, 3);

  // divisória + validade em duas linhas
  ctx.fillStyle = '#000';
  ctx.fillRect(Q.x, Q.y + 272, Q.w, 2);
  ctx.fillStyle = '#111';
  ctx.font = `400 29px ${F}`;
  espacado(ctx, 'VÁLIDO ENQUANTO O QR CODE', x, Q.y + 318, 4);
  espacado(ctx, 'INDICAR SÓCIO ATIVO', x, Q.y + 357, 4);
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
