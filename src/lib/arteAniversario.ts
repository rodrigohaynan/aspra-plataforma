// Arte de aniversário com o nome do associado (gerada no aparelho, sem custo de servidor).
// Com imagem no modelo: usa a imagem e escreve o nome numa faixa verde embaixo.
// Sem imagem: arte padrão verde com o brasão e o lema.

const carregar = (src: string) =>
  new Promise<HTMLImageElement>((ok, erro) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = () => erro(new Error('Não foi possível carregar a imagem da arte.'));
    img.src = src;
  });

function ajustar(ctx: CanvasRenderingContext2D, texto: string, maxW: number, tam: number, peso = 800) {
  let t = tam;
  do { ctx.font = `${peso} ${t}px Montserrat, system-ui, sans-serif`; t -= 2; } while (ctx.measureText(texto).width > maxW && t > 24);
}

export async function gerarArteAniversario(nome: string, base?: string | null): Promise<File> {
  await document.fonts?.load('800 40px Montserrat').catch(() => undefined);
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const nomeCurto = nome.trim();
  if (base) {
    const img = await carregar(base);
    const W = 1080, H = Math.round(Math.min(1350, Math.max(1080, (img.height / img.width) * W)));
    c.width = W; c.height = H;
    const esc = Math.max(W / img.width, H / img.height);
    ctx.drawImage(img, (W - img.width * esc) / 2, (H - img.height * esc) / 2, img.width * esc, img.height * esc);
    const fh = 220;
    const g = ctx.createLinearGradient(0, H - fh - 60, 0, H);
    g.addColorStop(0, 'rgba(6,64,31,0)'); g.addColorStop(0.3, 'rgba(6,64,31,.92)'); g.addColorStop(1, 'rgba(4,46,22,.98)');
    ctx.fillStyle = g; ctx.fillRect(0, H - fh - 60, W, fh + 60);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = '600 38px Montserrat, system-ui, sans-serif';
    ctx.fillText('Feliz aniversário,', W / 2, H - 140);
    ctx.fillStyle = '#f2c94c'; ajustar(ctx, nomeCurto, W - 120, 76);
    ctx.fillText(nomeCurto, W / 2, H - 60);
  } else {
    const W = 1080, H = 1350; c.width = W; c.height = H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a5a2c'); g.addColorStop(1, '#042e16');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4a72c'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80);
    try { const b = await carregar('/brand/brasao-contorno-512.png'); ctx.drawImage(b, W / 2 - 210, 150, 420, 420); } catch { /* sem brasão */ }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff'; ctx.font = '700 64px Montserrat, system-ui, sans-serif';
    ctx.fillText('Feliz aniversário!', W / 2, 720);
    ctx.fillStyle = '#f2c94c'; ajustar(ctx, nomeCurto, W - 160, 88);
    ctx.fillText(nomeCurto, W / 2, 840);
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ['A ASPRA-MS deseja muita saúde, paz', 'e conquistas no seu novo ano.'].forEach((l, i) => ctx.fillText(l, W / 2, 950 + i * 50));
    ctx.fillStyle = '#ffffff'; ctx.font = '800 40px Montserrat, system-ui, sans-serif';
    ctx.fillText('ASPRA-MS', W / 2, H - 170);
    ctx.fillStyle = '#d4a72c'; ctx.font = '600 30px Montserrat, system-ui, sans-serif';
    ctx.fillText('União e Justiça', W / 2, H - 120);
  }
  const blob = await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a arte.'))), 'image/jpeg', 0.9));
  return new File([blob], 'aniversario-aspra-ms.jpg', { type: 'image/jpeg' });
}
