import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Maximize2, RefreshCw, RotateCw, Share2, X, ZoomIn } from 'lucide-react';
import { flash, Modal } from './ui';
import { CH, CW, cartaoCompleto, desenharFrente, desenharVerso, FOTO_H, FOTO_W } from '../lib/cartao';
import { errMsg } from '../lib/format';
import { DEMO, save, supabase } from '../lib/store';
import type { Associado } from '../lib/types';

/** Salva a foto do cartão. O associado só consegue mudar a própria foto (função no banco). */
export async function salvarFoto(a: Associado, foto: string, porEquipe: string | null) {
  if (DEMO || porEquipe) {
    await save<Partial<Associado>>('associados', { ...a, foto }, porEquipe ?? undefined);
    return;
  }
  const { error } = await supabase!.rpc('atualizar_minha_foto', { foto });
  if (error) throw error;
  await save<Partial<Associado>>('associados', { ...a, foto }).catch(() => undefined);
}

export function CartaoVirtual({ a, porEquipe = null, compacto }: { a: Associado; porEquipe?: string | null; compacto?: boolean }) {
  const frente = useRef<HTMLCanvasElement>(null);
  const verso = useRef<HTMLCanvasElement>(null);
  const [lado, setLado] = useState<'frente' | 'verso'>('verso');
  const [editar, setEditar] = useState(false);
  const [cheia, setCheia] = useState<{ verso: string; frente: string } | null>(null); // imagens abertas em tela cheia
  const [viradaCheia, setViradaCheia] = useState(false);
  const [atual, setAtual] = useState(a);
  useEffect(() => setAtual(a), [a]);
  useEffect(() => {
    if (frente.current) desenharFrente(frente.current).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (verso.current) desenharVerso(verso.current, atual).catch(() => undefined);
  }, [atual]);

  useEffect(() => {
    if (!cheia) return;
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setCheia(null);
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [cheia]);

  const abrirCheia = () => {
    setLado('verso');
    setViradaCheia(false);
    const img = (c: HTMLCanvasElement | null) => c?.toDataURL('image/jpeg', 0.92) ?? '';
    setCheia({ verso: img(verso.current), frente: img(frente.current) });
  };
  const baixar = async () => {
    const blob = await cartaoCompleto(atual);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `cartao-socio-aspra-${(atual.nome_guerra || atual.nome.split(' ')[0]).toLowerCase()}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  };
  const compartilhar = async () => {
    try {
      const blob = await cartaoCompleto(atual);
      const file = new File([blob], 'cartao-socio-aspra-ms.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Cartão de Sócio ASPRA-MS' });
      else await baixar();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') flash(errMsg(e), true);
    }
  };

  return (
    <div className="cartao-socio">
      <div className={'cartao-flip' + (lado === 'frente' ? ' mostra-frente' : '')} onClick={() => setLado(lado === 'frente' ? 'verso' : 'frente')} title="Toque para virar">
        <div className="cartao-face verso" style={{ backgroundImage: 'url(/brand/cartao-verde-verso.webp)' }}><canvas ref={verso} width={CW} height={CH} aria-label="Verso do cartão de sócio" /></div>
        <div className="cartao-face frente" style={{ backgroundImage: 'url(/brand/cartao-verde-frente.webp)' }}><canvas ref={frente} width={CW} height={CH} aria-label="Frente do cartão de sócio" /></div>
      </div>
      <div className="linha cartao-acoes" style={{ justifyContent: 'center', marginTop: 12 }}>
        {!compacto && <button className="btn peq primario acao-parceiro" onClick={abrirCheia}><Maximize2 size={14} /> Abrir em tela cheia</button>}
        <button className="btn peq" onClick={() => setLado(lado === 'frente' ? 'verso' : 'frente')}><RotateCw size={14} /> Virar</button>
        <button className="btn peq" onClick={() => setEditar(true)}><Camera size={14} /> <span className="so-desk">{atual.foto ? 'Trocar foto' : 'Enviar foto'}</span><span className="so-mob">Foto</span></button>
        <button className="btn peq" onClick={compartilhar}><Share2 size={14} /> <span className="so-desk">Compartilhar</span><span className="so-mob">Enviar</span></button>
        <button className="btn peq" onClick={baixar}><Download size={14} /> Baixar</button>
      </div>
      {editar && (
        <EditorFoto
          inicial={atual.foto}
          onClose={() => setEditar(false)}
          onSalvar={async (foto) => {
            try {
              await salvarFoto(atual, foto, porEquipe);
              setAtual({ ...atual, foto });
              setEditar(false);
              flash('Foto do cartão atualizada.');
            } catch (e) {
              flash(errMsg(e), true);
            }
          }}
        />
      )}
      {cheia && (
        <div className="cartao-cheia" role="dialog" aria-modal="true" aria-label="Carteirinha em tela cheia" onClick={() => setCheia(null)}>
          <button className={'cartao-cheia-virar' + (viradaCheia ? ' mostra-frente' : '')} autoFocus aria-label="Virar a carteirinha" onClick={(e) => { e.stopPropagation(); setViradaCheia(!viradaCheia); }}>
            <img className="cartao-face verso" src={cheia.verso} alt="Verso do cartão de sócio, com o QR Code" />
            <img className="cartao-face frente" src={cheia.frente} alt="Frente do cartão de sócio" />
          </button>
          <button className="cartao-cheia-fechar" onClick={() => setCheia(null)}><X size={18} /> Fechar</button>
          <small>Toque na carteirinha para virar. O parceiro lê o QR Code para conferir se você está ativo.</small>
        </div>
      )}
    </div>
  );
}

/** Enviar e posicionar a foto: arrastar para mover, controle para aproximar. */
export function EditorFoto({ inicial, onSalvar, onClose }: { inicial?: string; onSalvar: (dataUrl: string) => void; onClose: () => void }) {
  const [src, setSrc] = useState<string | undefined>(inicial);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const arrasto = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const VW = 300;
  const VH = Math.round((VW * FOTO_H) / FOTO_W);

  useEffect(() => {
    if (!src) return setImg(null);
    const i = new Image();
    i.onload = () => {
      setImg(i);
      setZoom(1);
      setPos({ x: 0, y: 0 });
    };
    i.src = src;
  }, [src]);

  // escala base: a foto cobre toda a moldura
  const base = img ? Math.max(VW / img.width, VH / img.height) : 1;
  const esc = base * zoom;
  const limitar = (x: number, y: number) => {
    if (!img) return { x, y };
    const mx = Math.max(0, (img.width * esc - VW) / 2);
    const my = Math.max(0, (img.height * esc - VH) / 2);
    return { x: Math.min(mx, Math.max(-mx, x)), y: Math.min(my, Math.max(-my, y)) };
  };

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const r = window.devicePixelRatio || 1;
    c.width = VW * r;
    c.height = VH * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
    ctx.fillStyle = '#eef2ef';
    ctx.fillRect(0, 0, VW, VH);
    if (!img) return;
    const w = img.width * esc;
    const h = img.height * esc;
    ctx.drawImage(img, VW / 2 - w / 2 + pos.x, VH / 2 - h / 2 + pos.y, w, h);
    // guia de enquadramento do rosto
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(VW / 2, VH * 0.37, VW * 0.24, VH * 0.21, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }, [img, esc, pos, VH]);

  useEffect(() => setPos((p) => limitar(p.x, p.y)), [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = () => {
    if (!img) return;
    setBusy(true);
    const out = document.createElement('canvas');
    out.width = FOTO_W;
    out.height = FOTO_H;
    const ctx = out.getContext('2d')!;
    const k = FOTO_W / VW;
    const w = img.width * esc * k;
    const h = img.height * esc * k;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, FOTO_W, FOTO_H);
    ctx.drawImage(img, FOTO_W / 2 - w / 2 + pos.x * k, FOTO_H / 2 - h / 2 + pos.y * k, w, h);
    onSalvar(out.toDataURL('image/jpeg', 0.86));
  };

  const abrir = (file?: File) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => setSrc(String(r.result));
    r.readAsDataURL(file);
  };

  return (
    <Modal
      titulo="Foto do cartão de sócio"
      onClose={onClose}
      base={
        <>
          <button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primario" onClick={salvar} disabled={!img || busy}>Usar esta foto</button>
        </>
      }
    >
      <div className="editor-foto">
        <div>
          <canvas
            ref={canvas}
            style={{ width: VW, height: VH, touchAction: 'none', cursor: img ? 'grab' : 'default' }}
            className="editor-foto-tela"
            onPointerDown={(e) => {
              if (!img) return;
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
              arrasto.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
            }}
            onPointerMove={(e) => {
              const d = arrasto.current;
              if (!d) return;
              const k = e.currentTarget.getBoundingClientRect().width / VW; // página aumentada: o dedo anda k vezes mais
              setPos(limitar(d.px + (e.clientX - d.x) / k, d.py + (e.clientY - d.y) / k));
            }}
            onPointerUp={() => (arrasto.current = null)}
            onWheel={(e) => img && setZoom((z) => Math.min(4, Math.max(1, z - e.deltaY * 0.0015)))}
          />
        </div>
        <div className="grade" style={{ alignContent: 'start' }}>
          <label className="btn">
            <Camera size={16} /> {img ? 'Escolher outra foto' : 'Escolher foto ou tirar agora'}
            <input type="file" accept="image/*" hidden onChange={(e) => abrir(e.target.files?.[0])} />
          </label>
          {img && (
            <>
              <label className="campo">
                <span><ZoomIn size={14} style={{ verticalAlign: -2 }} /> Aproximar</span>
                <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ padding: 0 }} />
              </label>
              <button className="btn peq" onClick={() => { setZoom(1); setPos({ x: 0, y: 0 }); }}><RefreshCw size={14} /> Centralizar</button>
            </>
          )}
          <ul className="peq-txt muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>
            <li>Arraste a foto para posicionar o rosto dentro do contorno.</li>
            <li>Foto de frente, rosto e ombros, fundo claro e sem óculos escuros ou boné.</li>
            <li>A foto aparece no cartão e na verificação do parceiro.</li>
          </ul>
        </div>
      </div>
    </Modal>
  );
}
