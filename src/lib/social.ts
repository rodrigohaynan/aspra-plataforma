// Gera a arte da notícia para Instagram/Facebook/WhatsApp no padrão visual da ASPRA-MS
// (verde escuro, dourado e a faixa "ASPRA SOMOS TODOS NÓS"), direto no navegador.
import { BRASAO_ARTE, ORG } from './config';
import type { Noticia } from './types';

export type Formato = 'feed' | 'quadrado' | 'story';
export const FORMATOS: Record<Formato, { w: number; h: number; nome: string; uso: string }> = {
  feed: { w: 1080, h: 1350, nome: 'Feed 4:5', uso: 'Instagram e Facebook' },
  quadrado: { w: 1080, h: 1080, nome: 'Quadrado', uso: 'Feed e WhatsApp' },
  story: { w: 1080, h: 1920, nome: 'Story', uso: 'Stories e status' },
};

const VERDE_ESCURO = '#04351a';
const VERDE = '#0b5a2c';
const OURO_1 = '#fff1a8';
const OURO_2 = '#f2c230';
const OURO_3 = '#b8860b';
const F = 'Montserrat, "Segoe UI", Arial, sans-serif';

const cache = new Map<string, Promise<HTMLImageElement>>();
export function loadImage(src: string): Promise<HTMLImageElement> {
  if (!cache.has(src))
    cache.set(
      src,
      new Promise((res, rej) => {
        const img = new Image();
        if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => rej(new Error('Não foi possível carregar a imagem.'));
        img.src = src;
      }),
    );
  return cache.get(src)!;
}

function ouro(ctx: CanvasRenderingContext2D, y0: number, y1: number) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, OURO_1);
  g.addColorStop(0.45, OURO_2);
  g.addColorStop(1, OURO_3);
  return g;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  // texto centralizado com espaçamento entre letras
  const chars = [...text];
  const total = chars.reduce((s, c) => s + ctx.measureText(c).width + spacing, -spacing);
  let cx = x - total / 2;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const c of chars) {
    ctx.fillText(c, cx, y);
    cx += ctx.measureText(c).width + spacing;
  }
  ctx.textAlign = prev;
  return total;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

function swooshes(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save();
  // faixa dourada no canto superior esquerdo
  ctx.fillStyle = ouro(ctx, 0, 220);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.42, 0);
  ctx.quadraticCurveTo(W * 0.18, 40, 0, 190);
  ctx.closePath();
  ctx.globalAlpha = 0.95;
  ctx.fill();
  ctx.fillStyle = VERDE_ESCURO;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.38, 0);
  ctx.quadraticCurveTo(W * 0.16, 30, 0, 168);
  ctx.closePath();
  ctx.fill();
  // faixa dourada no canto inferior direito
  ctx.fillStyle = ouro(ctx, H - 220, H);
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W * 0.58, H);
  ctx.quadraticCurveTo(W * 0.82, H - 40, W, H - 190);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = VERDE_ESCURO;
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W * 0.62, H);
  ctx.quadraticCurveTo(W * 0.84, H - 30, W, H - 168);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function goldLine(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, 'rgba(242,194,48,0)');
  g.addColorStop(0.5, OURO_2);
  g.addColorStop(1, 'rgba(242,194,48,0)');
  ctx.strokeStyle = g;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
}

export interface OpcoesArte {
  chamada?: string; // texto do botão dourado
  mostrarResumo?: boolean;
}

export async function desenharPost(
  canvas: HTMLCanvasElement,
  n: Pick<Noticia, 'titulo' | 'resumo' | 'categoria' | 'imagem'>,
  formato: Formato,
  op: OpcoesArte = {},
) {
  const { w: W, h: H } = FORMATOS[formato];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  await Promise.all([
    document.fonts?.load(`900 80px Montserrat`),
    document.fonts?.load(`italic 800 30px Montserrat`),
    document.fonts?.load(`600 30px Montserrat`),
    document.fonts?.load(`400 30px Montserrat`),
  ]).catch(() => undefined);
  const brasao = await loadImage(BRASAO_ARTE);
  const foto = n.imagem ? await loadImage(n.imagem).catch(() => null) : null;

  // fundo
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 60, W / 2, H * 0.5, H * 0.85);
  bg.addColorStop(0, '#11733a');
  bg.addColorStop(0.55, VERDE);
  bg.addColorStop(1, VERDE_ESCURO);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const photoH = foto ? Math.round(H * (formato === 'story' ? 0.5 : formato === 'quadrado' ? 0.47 : 0.52)) : 0;
  if (foto) {
    drawCover(ctx, foto, 0, 0, W, photoH);
    const fade = ctx.createLinearGradient(0, photoH * 0.35, 0, photoH);
    fade.addColorStop(0, 'rgba(6,64,31,0)');
    fade.addColorStop(0.75, 'rgba(8,80,39,0.85)');
    fade.addColorStop(1, VERDE);
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, W, photoH + 2);
    const topo = ctx.createLinearGradient(0, 0, 0, 260);
    topo.addColorStop(0, 'rgba(0,0,0,0.45)');
    topo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = topo;
    ctx.fillRect(0, 0, W, 260);
  }
  swooshes(ctx, W, H);

  // brasão
  let y: number;
  ctx.textBaseline = 'alphabetic';
  if (foto) {
    const bw = formato === 'story' ? 190 : 158;
    const bh = (brasao.height / brasao.width) * bw;
    const bx = formato === 'story' ? W / 2 - bw / 2 : 44;
    ctx.drawImage(brasao, bx, formato === 'story' ? 70 : 34, bw, bh);
    if (formato !== 'story') {
      ctx.fillStyle = '#fff';
      ctx.font = `600 19px ${F}`;
      ctx.textAlign = 'left';
      const linhas = ['ASSOCIAÇÃO DE PRAÇAS', 'DA POLÍCIA MILITAR E DO', 'CORPO DE BOMBEIROS MILITAR', 'DE MATO GROSSO DO SUL'];
      ctx.fillStyle = OURO_2;
      ctx.fillRect(bx + bw + 18, 52, 3, 104);
      ctx.fillStyle = '#fff';
      linhas.forEach((l, i) => ctx.fillText(l, bx + bw + 34, 72 + i * 26));
    }
    y = photoH - (formato === 'story' ? 30 : 60);
  } else {
    const bw = formato === 'story' ? 360 : formato === 'quadrado' ? 250 : 300;
    const bh = (brasao.height / brasao.width) * bw;
    const top = formato === 'story' ? 170 : 70;
    ctx.drawImage(brasao, W / 2 - bw / 2, top, bw, bh);
    y = top + bh + (formato === 'story' ? 90 : 56);
  }

  // rodapé e chamada (de baixo para cima)
  const footerY = H - (formato === 'story' ? 110 : 52);
  const pillH = formato === 'story' ? 96 : 82;
  const pillY = footerY - 46 - pillH;
  const maxBlock = pillY - 36 - y;

  // bloco de texto: categoria + título + resumo (ajusta o tamanho até caber)
  const maxW = W - 130;
  let size = formato === 'story' ? 104 : formato === 'quadrado' ? 78 : 90;
  let tLines: string[] = [];
  let rLines: string[] = [];
  const rSize = formato === 'story' ? 36 : 30;
  const mostrarResumo = op.mostrarResumo !== false && Boolean(n.resumo);
  const titulo = n.titulo.toUpperCase();
  for (; size >= 44; size -= 4) {
    ctx.font = `900 ${size}px ${F}`;
    tLines = wrap(ctx, titulo, maxW);
    ctx.font = `400 ${rSize}px ${F}`;
    rLines = mostrarResumo ? wrap(ctx, n.resumo, maxW - 40) : [];
    const maxR = formato === 'quadrado' ? 2 : 3;
    if (rLines.length > maxR) {
      rLines = rLines.slice(0, maxR);
      rLines[maxR - 1] = rLines[maxR - 1].replace(/\s+\S*$/, '') + '…';
    }
    const h = 54 + tLines.length * size * 1.04 + (rLines.length ? 30 + rLines.length * rSize * 1.35 : 0);
    if (h <= maxBlock && tLines.length <= 5) break;
  }
  const blockH = 54 + tLines.length * size * 1.04 + (rLines.length ? 30 + rLines.length * rSize * 1.35 : 0);
  if (!foto) y += Math.max(0, (maxBlock - blockH) / 2);

  // categoria
  ctx.textAlign = 'center';
  ctx.font = `600 ${formato === 'story' ? 32 : 27}px ${F}`;
  ctx.fillStyle = OURO_2;
  const kicker = (n.categoria === 'Jurídico' ? 'JURÍDICO DA ASPRA-MS' : n.categoria.toUpperCase());
  const kw = spaced(ctx, kicker, W / 2, y + 30, 5);
  goldLine(ctx, W / 2 - kw / 2 - 150, W / 2 - kw / 2 - 22, y + 20);
  goldLine(ctx, W / 2 + kw / 2 + 22, W / 2 + kw / 2 + 150, y + 20);
  y += 54;

  // título (última linha em dourado, como nas artes da ASPRA)
  ctx.font = `900 ${size}px ${F}`;
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  tLines.forEach((l, i) => {
    const ly = y + size * 0.86 + i * size * 1.04;
    const ultima = i === tLines.length - 1 && tLines.length > 1;
    ctx.fillStyle = ultima ? ouro(ctx, ly - size * 0.85, ly) : '#ffffff';
    ctx.fillText(l, W / 2, ly);
  });
  ctx.shadowColor = 'transparent';
  y += tLines.length * size * 1.04;

  if (rLines.length) {
    y += 30;
    ctx.font = `400 ${rSize}px ${F}`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    rLines.forEach((l, i) => ctx.fillText(l, W / 2, y + rSize + i * rSize * 1.35));
  }

  // botão dourado
  const chamada = (op.chamada || 'LEIA A MATÉRIA COMPLETA NO SITE').toUpperCase();
  ctx.font = `800 ${formato === 'story' ? 32 : 27}px ${F}`;
  const tw = ctx.measureText(chamada).width;
  const pw = Math.min(W - 120, tw + pillH + 80);
  const px = W / 2 - pw / 2;
  ctx.fillStyle = ouro(ctx, pillY, pillY + pillH);
  roundRect(ctx, px, pillY, pw, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // seta
  const cx = px + pillH / 2 + 6;
  const cy = pillY + pillH / 2;
  ctx.fillStyle = VERDE_ESCURO;
  ctx.beginPath();
  ctx.arc(cx, cy, pillH / 2 - 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OURO_2;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 12);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx - 6, cy + 12);
  ctx.stroke();
  ctx.fillStyle = VERDE_ESCURO;
  ctx.textAlign = 'center';
  ctx.fillText(chamada, px + pillH + (pw - pillH) / 2 - 6, cy + 10);

  // rodapé "ASPRA SOMOS TODOS NÓS."
  ctx.font = `italic 800 ${formato === 'story' ? 34 : 28}px ${F}`;
  ctx.fillStyle = '#fff';
  const slogan = ORG.slogan.toUpperCase() + '.';
  const sw = ctx.measureText(slogan).width;
  ctx.fillText(slogan, W / 2, footerY);
  goldLine(ctx, 60, W / 2 - sw / 2 - 24, footerY - 10);
  goldLine(ctx, W / 2 + sw / 2 + 24, W - 60, footerY - 10);
  ctx.font = `600 20px ${F}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`${ORG.site}  ·  @${ORG.instagram}`, W / 2, footerY + 34);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const EMOJI: Record<string, string> = {
  Jurídico: '⚖️',
  Parceiros: '🤝',
  Eventos: '🎉',
  Representação: '🏛️',
  'Nota oficial': '📢',
  Editais: '📄',
  'Concursos e cursos': '🎓',
  Institucional: '🟢',
};

export function gerarLegenda(n: Pick<Noticia, 'titulo' | 'resumo' | 'categoria'>, link: string) {
  const tag = '#' + n.categoria.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
  return [
    `${EMOJI[n.categoria] ?? '📰'} ${n.titulo.toUpperCase()}`,
    '',
    n.resumo,
    '',
    `📲 Leia a matéria completa no site: ${link}`,
    `📍 ${ORG.enderecoCurto}`,
    `📞 WhatsApp ${ORG.telefone}`,
    '',
    `${ORG.slogan}.`,
    '',
    [...ORG.hashtags, tag].join(' '),
  ].join('\n');
}

export function canvasBlob(c: HTMLCanvasElement): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar a imagem'))), 'image/png'));
}
