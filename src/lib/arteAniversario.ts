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

/** Nome completo: uma linha se couber; senão duas linhas equilibradas. Nunca corta nem abrevia. */
function linhasNome(ctx: CanvasRenderingContext2D, nome: string, maxW: number, tam: number): { linhas: string[]; tam: number } {
  const fonte = (t: number) => { ctx.font = `800 ${t}px Montserrat, system-ui, sans-serif`; };
  for (let t = tam; t >= Math.round(tam * 0.72); t -= 2) { fonte(t); if (ctx.measureText(nome).width <= maxW) return { linhas: [nome], tam: t }; }
  const p = nome.split(' ');
  let melhor = [nome, ''];
  let dif = Infinity;
  for (let i = 1; i < p.length; i++) {
    const a = p.slice(0, i).join(' '), b = p.slice(i).join(' ');
    fonte(100); const d = Math.abs(ctx.measureText(a).width - ctx.measureText(b).width);
    if (d < dif) { dif = d; melhor = [a, b]; }
  }
  let t = tam;
  do { fonte(t); t -= 2; } while (Math.max(...melhor.map((l) => ctx.measureText(l).width)) > maxW && t > 22);
  return { linhas: melhor.filter(Boolean), tam: t + 2 };
}


/** Layout definido pela Comunicação (modelo de aniversário). */
export interface ArteConfig {
  posicao?: 'baixo' | 'centro' | 'topo';
  titulo?: string;
  cor_nome?: string;
  cor_faixa?: string;
  faixa?: boolean;
  texto_antecipado?: string;
  mostrar_data?: boolean;
}

export async function gerarArteAniversario(nome: string, base?: string | null, cfg: ArteConfig = {}, data?: string): Promise<File> {
  const c = await desenharArte(nome, base, cfg, data);
  const blob = await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Falha ao gerar a arte.'))), 'image/png'));
  return new File([blob], 'aniversario-aspra-ms.png', { type: 'image/png' });
}

export async function desenharArte(nome: string, base?: string | null, cfg: ArteConfig = {}, data?: string): Promise<HTMLCanvasElement> {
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
    const pos = cfg.posicao ?? 'baixo';
    const fh = 270;
    const y0 = pos === 'topo' ? 0 : pos === 'centro' ? (H - fh) / 2 : H - fh;
    if (cfg.faixa !== false) {
      const cor = cfg.cor_faixa || '#06401f';
      const g = pos === 'baixo' ? ctx.createLinearGradient(0, y0 - 60, 0, H) : pos === 'topo' ? ctx.createLinearGradient(0, y0 + fh + 60, 0, 0) : null;
      if (g) { g.addColorStop(0, cor + '00'); g.addColorStop(0.3, cor + 'eb'); g.addColorStop(1, cor + 'fa'); ctx.fillStyle = g; ctx.fillRect(0, pos === 'baixo' ? y0 - 60 : 0, W, fh + 60); }
      else { ctx.fillStyle = cor + 'e6'; ctx.fillRect(0, y0, W, fh); }
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = '600 38px Montserrat, system-ui, sans-serif';
    ctx.fillText(cfg.titulo || 'Feliz aniversário,', W / 2, y0 + 80);
    ctx.fillStyle = cfg.cor_nome || '#f2c94c';
    const n = linhasNome(ctx, nomeCurto, W - 120, 66);
    const yN = n.linhas.length > 1 ? y0 + 135 : y0 + 160;
    n.linhas.forEach((l, i) => ctx.fillText(l, W / 2, yN + i * (n.tam + 8)));
    if (cfg.mostrar_data && data) { ctx.fillStyle = '#ffffff'; ctx.font = '500 26px Montserrat, system-ui, sans-serif'; ctx.fillText(data, W / 2, yN + (n.linhas.length - 1) * (n.tam + 8) + 44); }
  } else {
    const W = 1080, H = 1350; c.width = W; c.height = H;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a5a2c'); g.addColorStop(1, '#042e16');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4a72c'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80);
    try { const b = await carregar('/brand/brasao-contorno-512.png'); const h = 420 * b.height / b.width; ctx.drawImage(b, W / 2 - 210, 360 - h / 2, 420, h); } catch { /* sem brasão */ }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff'; ctx.font = '700 64px Montserrat, system-ui, sans-serif';
    ctx.fillText((cfg.titulo || 'Feliz aniversário!').replace(/,$/, '!'), W / 2, 720);
    ctx.fillStyle = cfg.cor_nome || '#f2c94c';
    const n = linhasNome(ctx, nomeCurto, W - 160, 76);
    n.linhas.forEach((l, i) => ctx.fillText(l, W / 2, (n.linhas.length > 1 ? 815 : 840) + i * (n.tam + 10)));
    const ySub = n.linhas.length > 1 ? 990 : 950;
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '500 34px Montserrat, system-ui, sans-serif';
    ['A ASPRA-MS deseja muita saúde, paz', 'e conquistas no seu novo ano.'].forEach((l, i) => ctx.fillText(l, W / 2, ySub + i * 50));
    ctx.fillStyle = '#ffffff'; ctx.font = '800 40px Montserrat, system-ui, sans-serif';
    ctx.fillText('ASPRA-MS', W / 2, H - 170);
    ctx.fillStyle = '#d4a72c'; ctx.font = '600 30px Montserrat, system-ui, sans-serif';
    ctx.fillText('União e Justiça', W / 2, H - 120);
  }
  return c;
}
