/* Recebe a "Semana de mídias" montada pela Cotidiana Soluções (agência que cuida de parte da mídia).
   A Cotidiana abre esta tela com ?receber=cotidiana numa janela própria. Depois do login, a tela avisa que
   está pronta; a Cotidiana entrega o pacote (stories e reels da semana, 3 opções por peça) e quem está
   logado confere e confirma o envio para a fila de aprovação. Nada é gravado sem esse clique.
   Também aceita o pacote como arquivo .json ("Importar pacote"). A Cotidiana pode pedir o retorno
   (status e opção escolhida) só dos pacotes que ela mesma mandou. */
import { useEffect, useRef, useState } from 'react';
import { CalendarClock, Upload } from 'lucide-react';
import { Modal, flash } from '../components/ui';
import { errMsg, fmtDate } from '../lib/format';
import { DEMO, save, uploadImagem } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import type { ItemImpl } from './Implantacao';

/** Endereços da Cotidiana que podem conversar com esta tela. */
function origemCotidiana(o: string) {
  try {
    const u = new URL(o);
    if (u.protocol === 'https:' && /^(www\.)?cotidianasolucoes\.com\.br$|^([a-z0-9-]+--)?cotidianasolucoes\.netlify\.app$/.test(u.hostname)) return true;
    return import.meta.env.DEV && (u.hostname === 'localhost' || u.hostname === '127.0.0.1');
  } catch { return false; }
}
export const recebendoCotidiana = () => new URLSearchParams(window.location.search).get('receber') === 'cotidiana';

export interface OpcaoPacote { imagem: string; horario: string; estilo: string; titulo?: string; texto?: string; legenda?: string; recomendada?: boolean }
export interface ItemPacote { ref: string; tipo: string; data: string; dia?: string; tema?: string; comemorativa?: string | null; titulo: string; opcoes: OpcaoPacote[] }
export interface Pacote { versao: number; id: string; origem: string; cliente?: string; semana: string; lembretes?: { data: string; nome: string }[]; itens: ItemPacote[] }

const txt = (v: unknown, n: number) => String(v ?? '').slice(0, n);
const IMG = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
/** Confere e limpa o que veio de fora antes de mostrar ou gravar. */
export function validaPacote(p: any): Pacote {
  if (!p || p.tipo !== 'cotidiana-midia-pacote' || p.versao !== 1 || !Array.isArray(p.itens)) throw new Error('Arquivo não é um pacote de mídias da Cotidiana.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.semana)) throw new Error('Pacote sem semana válida.');
  const itens = p.itens.slice(0, 40).map((i: any) => {
    if (!Array.isArray(i?.opcoes) || !i.opcoes.length) throw new Error('Peça sem opções no pacote.');
    return {
      ref: txt(i.ref, 80), tipo: ['Story', 'Reels', 'Post'].includes(i.tipo) ? i.tipo : 'Story', data: /^\d{4}-\d{2}-\d{2}$/.test(i.data) ? i.data : p.semana,
      dia: txt(i.dia, 20), tema: txt(i.tema, 80), comemorativa: i.comemorativa ? txt(i.comemorativa, 80) : null, titulo: txt(i.titulo, 140),
      opcoes: i.opcoes.slice(0, 3).map((o: any) => {
        if (typeof o?.imagem !== 'string' || o.imagem.length > 3_000_000 || !IMG.test(o.imagem)) throw new Error('Imagem inválida no pacote.');
        return { imagem: o.imagem, horario: /^\d{2}:\d{2}$/.test(o.horario) ? o.horario : '', estilo: txt(o.estilo, 60), titulo: txt(o.titulo, 140), texto: txt(o.texto, 900), legenda: txt(o.legenda, 2200), recomendada: o.recomendada === true };
      }),
    };
  });
  return { versao: 1, id: txt(p.id, 80), origem: 'Cotidiana Soluções', cliente: txt(p.cliente, 60), semana: p.semana, lembretes: (Array.isArray(p.lembretes) ? p.lembretes : []).slice(0, 12).map((l: any) => ({ data: txt(l?.data, 10), nome: txt(l?.nome, 90) })), itens };
}

/** Retorno para a Cotidiana: status e opção escolhida de cada peça de um pacote. */
export function retornoDe(itens: ItemImpl[], pacote: string) {
  return itens.filter((i) => i.dados.cotidiana?.pacote === pacote).map((i) => {
    const h = (i.dados.historico ?? []).at(-1);
    return { ref: i.dados.cotidiana.ref, status: i.status, escolhida: Number.isInteger(i.dados.escolhida) ? i.dados.escolhida : null, obs: h?.obs ?? '', por: h?.por ?? '', em: h?.em ?? '' };
  });
}

/** Ouve a janela da Cotidiana e mostra o pacote recebido. */
export function useRecebeCotidiana(itens: ItemImpl[]) {
  const [pacote, setPacote] = useState<{ p: Pacote; origem?: string; jan?: MessageEventSource | null } | null>(null);
  const ref = useRef(itens); ref.current = itens;
  useEffect(() => {
    if (!recebendoCotidiana() || !window.opener) return;
    const ouve = (e: MessageEvent) => {
      if (!origemCotidiana(e.origin) || e.source !== window.opener || !e.data || typeof e.data !== 'object') return;
      if (e.data.tipo === 'cotidiana-midia-pacote') {
        try { setPacote({ p: validaPacote(e.data.pacote), origem: e.origin, jan: e.source }); } catch (er) { flash(errMsg(er), true); }
      } else if (e.data.tipo === 'cotidiana-midia-pedir-retorno' && typeof e.data.pacote === 'string') {
        (e.source as Window).postMessage({ tipo: 'cotidiana-midia-retorno', pacote: e.data.pacote, itens: retornoDe(ref.current, e.data.pacote) }, e.origin);
        flash('Aprovações enviadas de volta para a Cotidiana.');
      }
    };
    window.addEventListener('message', ouve);
    // só diz que está pronta; não manda nenhum dado
    window.opener.postMessage({ tipo: 'cotidiana-midia-pronto' }, '*');
    return () => window.removeEventListener('message', ouve);
  }, []);
  return { pacote, setPacote };
}

/** Botão "Importar pacote" (arquivo .json baixado na Cotidiana). */
export function ImportarPacote({ onPacote }: { onPacote: (p: Pacote) => void }) {
  return (
    <label className="btn" title="Pacote .json da Semana de mídias da Cotidiana">
      <Upload size={16} /> Importar pacote
      <input type="file" accept="application/json,.json" hidden onChange={async (e) => {
        const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
        try { if (f.size > 40 * 1024 * 1024) throw new Error('Arquivo grande demais.'); onPacote(validaPacote(JSON.parse(await f.text()))); } catch (er) { flash(errMsg(er), true); }
      }} />
    </label>
  );
}

/** Na simulação as imagens ficam no navegador: guarda uma versão pequena para caber. */
function reduz(dataUrl: string, larg: number): Promise<string> {
  return new Promise((ok, falha) => {
    const img = new Image(); img.onerror = () => falha(new Error('Imagem inválida'));
    img.onload = () => { const k = Math.min(1, larg / img.width); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.7)); };
    img.src = dataUrl;
  });
}

export function ConferirPacote({ u, p, itens, onClose, onEnviado }: { u: UsuarioEquipe; p: Pacote; itens: ItemImpl[]; onClose: () => void; onEnviado?: (n: number) => void }) {
  const ja = new Set(itens.filter((i) => i.dados.cotidiana?.pacote === p.id).map((i) => i.dados.cotidiana.ref));
  const novos = p.itens.filter((i) => !ja.has(i.ref));
  const [busy, setBusy] = useState('');
  const enviar = async () => {
    setBusy('Enviando…');
    try {
      let n = 0;
      for (const [k, it] of novos.entries()) {
        setBusy(`Enviando ${k + 1} de ${novos.length}…`);
        const opcoes = [];
        for (const o of it.opcoes) opcoes.push({ ...o, imagem: await uploadImagem(DEMO ? await reduz(o.imagem, 360) : o.imagem, 'aprovacoes') });
        await save('aprovacoes_midia', {
          status: 'aguardando', criado_por: u.nome, criado_em: new Date().toISOString(),
          dados: { tipo: it.tipo, canal: 'Instagram', titulo: it.titulo, data: it.data, horario: opcoes[0].horario, texto: opcoes[0].legenda, imagem: opcoes[0].imagem, opcoes, tema: it.tema, comemorativa: it.comemorativa,
            origem: p.origem, cotidiana: { pacote: p.id, ref: it.ref, semana: p.semana }, ...(k === 0 && p.lembretes?.length ? { lembretes: p.lembretes } : {}), historico: [] },
        }, u.nome);
        n++;
      }
      flash(`${n} peças da Cotidiana na fila de aprovação.`);
      onEnviado?.(n); onClose();
    } catch (e) { flash(errMsg(e), true); setBusy(''); }
  };
  return (
    <Modal titulo={`Semana de mídias da Cotidiana · ${fmtDate(p.semana)}`} onClose={onClose} largo base={<>
      <button className="btn" onClick={onClose} disabled={!!busy}>Cancelar</button>
      <button className="btn primario" disabled={!!busy || !novos.length} onClick={enviar}>{busy || `Enviar ${novos.length} peças para aprovação`}</button>
    </>}>
      <p className="muted peq-txt" style={{ marginTop: 0 }}>{p.itens.length} peças (stories e reels), cada uma com até 3 opções de horário e estilo. Quem aprova escolhe uma opção por peça.{ja.size ? ` ${ja.size} já estavam na fila e não serão repetidas.` : ''}</p>
      {!!p.lembretes?.length && <p className="peq-txt"><CalendarClock size={14} /> Próximas datas: {p.lembretes.map((l) => `${fmtDate(l.data)} ${l.nome}`).join(' · ')}</p>}
      <div className="cot-lista">
        {p.itens.map((it) => (
          <div key={it.ref} className={'cot-item' + (ja.has(it.ref) ? ' ja' : '')}>
            <b>{it.titulo}</b>{it.comemorativa && <span className="tag ouro">{it.comemorativa}</span>}
            <div className="cot-ops">{it.opcoes.map((o, k) => <figure key={k}><img src={o.imagem} alt={`Opção ${k + 1}`} loading="lazy" /><figcaption>{k + 1} · {o.horario} · {o.estilo}{o.recomendada ? ' · ★ recomendada' : ''}</figcaption></figure>)}</div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/** Escolha de uma das opções dentro da tela de aprovação. */
export function EscolherOpcao({ i, escolhida, onEscolher, pode }: { i: ItemImpl; escolhida: number | null; onEscolher: (k: number) => void; pode: boolean }) {
  const ops: OpcaoPacote[] = i.dados.opcoes ?? [];
  return (
    <div className="cot-escolha">
      <p className="peq-txt" style={{ margin: '0 0 8px' }}><b>{pode ? 'Escolha uma opção para aprovar' : 'Opções enviadas'}</b>{pode && ops.some((o) => o.recomendada) ? ' (a recomendada já vem marcada: se estiver boa, é só aprovar)' : ''}</p>
      <div className="cot-ops grande">
        {ops.map((o, k) => (
          <button key={k} type="button" className={'cot-op' + (escolhida === k ? ' esc' : '')} disabled={!pode} onClick={() => onEscolher(k)} aria-pressed={escolhida === k}>
            <img src={o.imagem} alt={`Opção ${k + 1}`} />
            <span><b>Opção {k + 1} · {o.horario}</b><small>{o.estilo}{o.recomendada ? ' · ★ recomendada pela agência' : ''}</small></span>
          </button>
        ))}
      </div>
      {escolhida != null && ops[escolhida] && <>
        {ops[escolhida].texto && <p className="peq-txt" style={{ whiteSpace: 'pre-wrap' }}><b>{i.dados.tipo === 'Reels' ? 'Roteiro' : 'Texto'}:</b> {ops[escolhida].texto}</p>}
        {ops[escolhida].legenda && <p className="peq-txt" style={{ whiteSpace: 'pre-wrap' }}><b>Legenda:</b> {ops[escolhida].legenda}</p>}
      </>}
    </div>
  );
}
