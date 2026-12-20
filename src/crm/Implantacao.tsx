import { useEffect, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { Sparkles, Check, Copy, Dices, Film, Images, ImagePlus, Mail, MessageCircle, Plus, Search, ShieldCheck, Ticket, UserPlus, X } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { compressImage, errMsg, fmtDate, fmtMoney, maskPhone, todayIso, waLink } from '../lib/format';
import { save, uploadImagem, useTable } from '../lib/store';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';
import { ConferirPacote, EscolherOpcao, ImportarPacote, useRecebeCotidiana, type Pacote } from './PacoteCotidiana';

/* ---------------- acesso ---------------- */
export type ModImpl = 'captacao' | 'convites' | 'sorteios' | 'aprovacoes' | 'albuns';
export const veImplantacao = (u: UsuarioEquipe) => u.admin || ['presidencia', 'vice', 'secretaria'].includes(u.setor);
/** Aprovação de mídia: Comunicação e demais enviam; Presidência e Secretaria aprovam. */
export const veAprovacoes = (u: UsuarioEquipe) => u.admin || ['presidencia', 'vice', 'secretaria', 'comunicacao'].includes(u.setor);
const veModulo = (u: UsuarioEquipe, _m: ModImpl) => veImplantacao(u);
const aprova = (u: UsuarioEquipe) => u.admin || ['presidencia', 'secretaria'].includes(u.setor);

export interface ItemImpl { id: string; modulo: ModImpl; dados: Record<string, any>; status: string; criado_por?: string | null; criado_em: string }
const salvar = (u: UsuarioEquipe, it: Partial<ItemImpl>) => save(it.modulo === 'aprovacoes' ? 'aprovacoes_midia' : 'implantacao_itens', { ...it, criado_por: it.criado_por ?? u.nome, criado_em: it.criado_em ?? new Date().toISOString() }, u.nome);
const nomeCurto = (a: Associado) => a.nome_guerra || a.nome.split(' ')[0];

const ABAS: { id: ModImpl; nome: string; ic: ReactNode }[] = [
  { id: 'convites', nome: 'Convites', ic: <Mail size={15} /> },
  { id: 'captacao', nome: 'Captação', ic: <UserPlus size={15} /> },
  { id: 'sorteios', nome: 'Sorteios', ic: <Ticket size={15} /> },
  { id: 'albuns', nome: 'Álbuns', ic: <Images size={15} /> },
];

export function Implantacao({ u }: { u: UsuarioEquipe }) {
  const abas = ABAS.filter((a) => veModulo(u, a.id));
  const [aba, setAba] = useState<ModImpl>(abas[0]?.id ?? 'convites');
  const { rows, loading } = useTable<ItemImpl>('implantacao_itens');
  const doModulo = (m: ModImpl) => rows.filter((r) => r.modulo === m).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  return (
    <>
      <Barra titulo="Futuras implantações" sub="Prévia de módulos adicionais para uma próxima etapa da plataforma." />
      <div className="impl-aviso"><Sparkles size={16} /> <span><b>Prévia, ainda não contratado.</b> Os dados são de exemplo. Estes módulos podem ser incluídos em uma próxima fase do projeto.</span></div>
      <div className="bloco" style={{ marginBottom: 16 }}><h2>Parabéns automático no WhatsApp</h2><p className="muted peq-txt">Todo dia às 8h o sistema enviaria sozinho a arte e a mensagem de aniversário, com o nome de cada associado, direto no WhatsApp dele. Exige a API oficial do WhatsApp Business (Meta), que cobra por mensagem enviada e precisa de número próprio e modelo aprovado. Hoje o envio é feito pela Secretaria, com um toque em Mensagens prontas → Com arte.</p></div>
      <div className="seg impl-abas">
        {abas.map((a) => (
          <button key={a.id} className={aba === a.id ? 'ativo' : ''} onClick={() => setAba(a.id)}>
            {a.ic} {a.nome}
          </button>
        ))}
      </div>
      {loading ? <p className="muted">Carregando…</p> : (
        <>
          {aba === 'convites' && <Convites u={u} itens={doModulo('convites')} />}
          {aba === 'captacao' && <Captacao u={u} itens={doModulo('captacao')} />}
          {aba === 'sorteios' && <Sorteios u={u} itens={doModulo('sorteios')} />}
          {aba === 'albuns' && <Albuns u={u} itens={doModulo('albuns')} />}
        </>
      )}
    </>
  );
}

/* =================== APROVAÇÃO DE MÍDIA (módulo em uso) =================== */
export function AprovacoesMidia({ u }: { u: UsuarioEquipe }) {
  const { rows, loading } = useTable<ItemImpl>('aprovacoes_midia');
  const itens = rows.map((r) => ({ ...r, modulo: 'aprovacoes' as ModImpl })).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  const { pacote, setPacote } = useRecebeCotidiana(itens);
  const [arquivo, setArquivo] = useState<Pacote | null>(null);
  const receb = pacote ?? (arquivo ? { p: arquivo } : null);
  return (
    <>
      <Barra titulo="Aprovação de mídia" sub="Posts, stories, vídeos, mensagens e anúncios passam pela Presidência ou pela Secretaria antes de publicar." />
      {loading ? <p className="muted">Carregando…</p> : <Aprovacoes u={u} itens={itens} onImportar={setArquivo} />}
      {receb && !loading && <ConferirPacote u={u} p={receb.p} itens={itens} onClose={() => { setPacote(null); setArquivo(null); }}
        onEnviado={(n) => { if (pacote?.jan && pacote.origem) (pacote.jan as Window).postMessage({ tipo: 'cotidiana-midia-recebido', pacote: pacote.p.id, itens: n }, pacote.origem); }} />}
    </>
  );
}

const TIPOS_MIDIA = ['Post', 'Story', 'Vídeo', 'Reels', 'Mensagem / comunicado', 'Anúncio / lead'];
const ST_APROV: Record<string, [string, string]> = { aguardando: ['Aguardando', 'ouro'], aprovado: ['Aprovado', 'verde'], ajustes: ['Pedir ajustes', 'laranja'], recusado: ['Recusado', 'vermelho'] };

/** Peças com data de hoje ou amanhã ainda sem aprovação: aviso para quem aprova liberar a tempo. */
const urgentes = (itens: ItemImpl[]) => {
  const hoje = todayIso(), amanha = new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Campo_Grande' });
  return itens.filter((i) => i.status === 'aguardando' && i.dados.data && i.dados.data <= amanha).map((i) => ({ i, hoje: i.dados.data <= hoje }));
};
const lembretesMidia = (itens: ItemImpl[]) => {
  const hoje = todayIso(); const vistos = new Map<string, { data: string; nome: string }>();
  for (const i of itens) for (const l of i.dados.lembretes ?? []) if (l.data >= hoje && !vistos.has(l.data + l.nome)) vistos.set(l.data + l.nome, l);
  return [...vistos.values()].sort((a, b) => a.data.localeCompare(b.data)).slice(0, 6);
};

function Aprovacoes({ u, itens, onImportar }: { u: UsuarioEquipe; itens: ItemImpl[]; onImportar: (p: Pacote) => void }) {
  const [filtro, setFiltro] = useState('aguardando');
  const [novo, setNovo] = useState(false);
  const [ver, setVer] = useState<ItemImpl | null>(null);
  const lista = itens.filter((i) => filtro === 'todos' || i.status === filtro);
  const urg = urgentes(itens), lem = lembretesMidia(itens);
  return (
    <>
      <div className="impl-topo">
        <div className="seg">
          {['aguardando', 'ajustes', 'aprovado', 'recusado', 'todos'].map((s) => <button key={s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>{s === 'todos' ? 'Todos' : ST_APROV[s][0]} ({s === 'todos' ? itens.length : itens.filter((i) => i.status === s).length})</button>)}
        </div>
        <span className="linha" style={{ gap: 8 }}>
          <ImportarPacote onPacote={onImportar} />
          <button className="btn primario" onClick={() => setNovo(true)}><Plus size={16} /> Enviar para aprovação</button>
        </span>
      </div>
      <p className="muted peq-txt">Posts, vídeos, mensagens e anúncios só são publicados depois do OK da <b>Presidência</b> ou da <b>Secretaria</b>.</p>
      {!!urg.length && <div className="cot-alerta"><b>{urg.length} {urg.length > 1 ? 'peças precisam' : 'peça precisa'} de aprovação para {urg.some((x) => x.hoje) ? 'hoje' : 'amanhã'}.</b> {aprova(u) ? 'Sem o seu OK a publicidade não sai no horário.' : 'Avise a Presidência ou a Secretaria.'} <button className="btn peq" onClick={() => { setFiltro('aguardando'); setVer(urg[0].i); }}>Ver agora</button></div>}
      {!!lem.length && <p className="peq-txt muted">Próximas datas: {lem.map((l) => `${fmtDate(l.data)} ${l.nome}`).join(' · ')}</p>}
      <div className="impl-grade">
        {lista.map((i) => (
          <button key={i.id} className="bloco impl-card" onClick={() => setVer(i)}>
            {i.dados.imagem ? <img src={i.dados.imagem} alt="" /> : <span className="impl-card-ic"><Film size={26} /></span>}
            <span className="impl-card-corpo">
              <span className="linha" style={{ gap: 6 }}><span className={'tag ' + ST_APROV[i.status]?.[1]}>{ST_APROV[i.status]?.[0] ?? i.status}</span><span className="tag">{i.dados.tipo}</span>{(i.dados.opcoes?.length ?? 0) > 1 && <span className="tag">{i.status === 'aprovado' && Number.isInteger(i.dados.escolhida) ? `opção ${i.dados.escolhida + 1}` : `${i.dados.opcoes.length} opções`}</span>}</span>
              <b>{i.dados.titulo}</b>
              <small className="muted">{i.dados.canal} · publicar em {fmtDate(i.dados.data)}{i.dados.horario ? ' às ' + i.dados.horario : ''} · {i.dados.origem ? 'por ' + i.dados.origem : 'por ' + i.criado_por}</small>
            </span>
          </button>
        ))}
        {!lista.length && <p className="muted">Nada neste filtro.</p>}
      </div>
      {novo && <NovaMidia u={u} onClose={() => setNovo(false)} />}
      {ver && <VerMidia u={u} i={ver} onClose={() => setVer(null)} />}
    </>
  );
}

function NovaMidia({ u, onClose }: { u: UsuarioEquipe; onClose: () => void }) {
  const [d, setD] = useState<Record<string, any>>({ tipo: 'Post', canal: 'Instagram', data: todayIso() });
  const [busy, setBusy] = useState(false);
  const up = (v: Record<string, any>) => setD((x) => ({ ...x, ...v }));
  const enviar = async () => {
    if (!d.titulo?.trim()) return flash('Dê um título.', true);
    setBusy(true);
    try { await salvar(u, { modulo: 'aprovacoes', status: 'aguardando', dados: { ...d, historico: [] } }); flash('Enviado para aprovação.'); onClose(); } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return (
    <Modal titulo="Enviar material para aprovação" onClose={onClose} base={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primario" disabled={busy} onClick={enviar}>Enviar</button></>}>
      <div className="grade">
        <div className="grade g2">
          <Campo label="Tipo"><select value={d.tipo} onChange={(e) => up({ tipo: e.target.value })}>{TIPOS_MIDIA.map((t) => <option key={t}>{t}</option>)}</select></Campo>
          <Campo label="Canal"><select value={d.canal} onChange={(e) => up({ canal: e.target.value })}>{['Instagram', 'Facebook', 'WhatsApp', 'Site', 'YouTube', 'TikTok'].map((t) => <option key={t}>{t}</option>)}</select></Campo>
        </div>
        <Campo label="Título"><input maxLength={140} value={d.titulo ?? ''} onChange={(e) => up({ titulo: e.target.value })} /></Campo>
        <Campo label="Legenda / texto"><textarea rows={4} maxLength={2200} value={d.texto ?? ''} onChange={(e) => up({ texto: e.target.value })} /></Campo>
        <div className="grade g2">
          <Campo label="Publicar em"><input type="date" value={d.data} onChange={(e) => up({ data: e.target.value })} /></Campo>
          <Campo label="Link do vídeo ou arquivo (Drive, YouTube…)"><input type="url" value={d.link ?? ''} onChange={(e) => up({ link: e.target.value })} /></Campo>
        </div>
        <UploadImagem pasta="aprovacoes" valor={d.imagem} onChange={(imagem) => up({ imagem })} />
      </div>
    </Modal>
  );
}

function VerMidia({ u, i, onClose }: { u: UsuarioEquipe; i: ItemImpl; onClose: () => void }) {
  const [obs, setObs] = useState('');
  const ops = i.dados.opcoes ?? [];
  const rec = ops.findIndex((o: { recomendada?: boolean }) => o.recomendada);
  const [esc, setEsc] = useState<number | null>(Number.isInteger(i.dados.escolhida) ? i.dados.escolhida : ops.length === 1 ? 0 : rec >= 0 && i.status === 'aguardando' ? rec : null);
  const decidir = async (status: string) => {
    if (status !== 'aprovado' && !obs.trim()) return flash('Escreva o que precisa mudar.', true);
    if (status === 'aprovado' && ops.length > 1 && esc == null) return flash('Escolha uma das opções antes de aprovar.', true);
    const escolha = status === 'aprovado' && esc != null && ops[esc] ? { escolhida: esc, imagem: ops[esc].imagem, horario: ops[esc].horario, texto: ops[esc].legenda ?? i.dados.texto } : {};
    try {
      await salvar(u, { ...i, status, dados: { ...i.dados, ...escolha, historico: [...(i.dados.historico ?? []), { status, por: u.nome, em: new Date().toISOString(), obs: obs.trim(), ...(esc != null ? { opcao: esc + 1 } : {}) }] } });
      flash(status === 'aprovado' ? 'Material aprovado: pode publicar.' : 'Resposta enviada.');
      onClose();
    } catch (e) { flash(errMsg(e), true); }
  };
  return (
    <Modal titulo={i.dados.titulo} onClose={onClose} largo base={aprova(u) ? <>
      <button className="btn perigo" onClick={() => decidir('recusado')}>Recusar</button>
      <button className="btn" onClick={() => decidir('ajustes')}>Pedir ajustes</button>
      <button className="btn primario" onClick={() => decidir('aprovado')}><Check size={15} /> Aprovar</button>
    </> : <button className="btn" onClick={onClose}>Fechar</button>}>
      <p className="linha" style={{ gap: 6, marginTop: 0 }}><span className={'tag ' + ST_APROV[i.status]?.[1]}>{ST_APROV[i.status]?.[0]}</span><span className="tag">{i.dados.tipo}</span><span className="muted peq-txt">{i.dados.canal} · {fmtDate(i.dados.data)}{i.dados.horario ? ' às ' + i.dados.horario : ''} · enviado por {i.dados.origem ?? i.criado_por}</span></p>
      {ops.length > 1 ? <EscolherOpcao i={i} escolhida={esc} onEscolher={setEsc} pode={aprova(u) && i.status !== 'aprovado'} /> : <>
        {i.dados.imagem && <img className="impl-midia" src={i.dados.imagem} alt="" />}
        {i.dados.texto && <p style={{ whiteSpace: 'pre-wrap' }}>{i.dados.texto}</p>}
      </>}
      {i.dados.link && <p><a href={i.dados.link} target="_blank" rel="noreferrer">Abrir vídeo / arquivo</a></p>}
      {(i.dados.historico ?? []).map((h: any, k: number) => <p key={k} className="muted peq-txt">• {ST_APROV[h.status]?.[0]}{h.opcao ? ` (opção ${h.opcao})` : ''} por {h.por} em {fmtDate(h.em)}{h.obs ? `: ${h.obs}` : ''}</p>)}
      {aprova(u) && <Campo label="Comentário (obrigatório para ajustes ou recusa)"><textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>}
    </Modal>
  );
}

/* =================== 2. CONVITES =================== */
function Convites({ u, itens }: { u: UsuarioEquipe; itens: ItemImpl[] }) {
  const [novo, setNovo] = useState<Record<string, any> | null>(null);
  const [aberto, setAberto] = useState<ItemImpl | null>(null);
  const atual = aberto ? itens.find((i) => i.id === aberto.id) ?? aberto : null;
  return (
    <>
      <div className="impl-topo"><b>Convites de eventos</b><button className="btn primario" onClick={() => setNovo({ data: todayIso(), hora: '20:00' })}><Plus size={16} /> Novo convite</button></div>
      <div className="impl-grade">
        {itens.map((c) => {
          const env = Object.keys(c.dados.enviados ?? {}).length;
          const conf = Object.values(c.dados.respostas ?? {}).filter((r) => r === 'sim').length;
          return (
            <button key={c.id} className="bloco impl-card" onClick={() => setAberto(c)}>
              {c.dados.imagem ? <img src={c.dados.imagem} alt="" /> : <span className="impl-card-ic"><Mail size={26} /></span>}
              <span className="impl-card-corpo"><b>{c.dados.titulo}</b><small className="muted">{fmtDate(c.dados.data)} às {c.dados.hora} · {c.dados.local}</small><small><b>{env}</b> enviados · <b>{conf}</b> confirmados</small></span>
            </button>
          );
        })}
        {!itens.length && <p className="muted">Nenhum convite criado.</p>}
      </div>
      {novo && (
        <Modal titulo="Novo convite" onClose={() => setNovo(null)} base={<button className="btn primario" onClick={async () => { if (!novo.titulo) return flash('Informe o evento.', true); await salvar(u, { modulo: 'convites', status: 'ativo', dados: { ...novo, enviados: {}, respostas: {} } }); setNovo(null); flash('Convite criado.'); }}>Criar</button>}>
          <div className="grade">
            <Campo label="Evento"><input value={novo.titulo ?? ''} placeholder="Ex.: Festa de fim de ano da ASPRA-MS" onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} /></Campo>
            <div className="grade g3"><Campo label="Data"><input type="date" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></Campo><Campo label="Hora"><input type="time" value={novo.hora} onChange={(e) => setNovo({ ...novo, hora: e.target.value })} /></Campo><Campo label="Local"><input value={novo.local ?? ''} onChange={(e) => setNovo({ ...novo, local: e.target.value })} /></Campo></div>
            <Campo label="Texto do convite" dica="Use {nome} para o nome de guerra."><textarea rows={3} value={novo.texto ?? 'Olá, {nome}! A ASPRA-MS convida você e sua família para {evento}, dia {data} às {hora}, em {local}. Confirme sua presença respondendo esta mensagem.'} onChange={(e) => setNovo({ ...novo, texto: e.target.value })} /></Campo>
            <UploadImagem pasta="albuns" valor={novo.imagem} onChange={(imagem) => setNovo({ ...novo, imagem })} />
          </div>
        </Modal>
      )}
      {atual && <ConviteLista u={u} c={atual} onClose={() => setAberto(null)} />}
    </>
  );
}

function ConviteLista({ u, c, onClose }: { u: UsuarioEquipe; c: ItemImpl; onClose: () => void }) {
  const { rows: assoc } = useTable<Associado>('associados');
  const [q, setQ] = useState('');
  const [d, setD] = useState(c.dados);
  const ativos = assoc.filter((a) => a.situacao === 'ativo' && (!q || (a.nome + ' ' + (a.unidade ?? '')).toLowerCase().includes(q.toLowerCase())));
  const texto = (a: Associado) => String(c.dados.texto || '').replaceAll('{nome}', nomeCurto(a)).replaceAll('{evento}', c.dados.titulo).replaceAll('{data}', fmtDate(c.dados.data)).replaceAll('{hora}', c.dados.hora).replaceAll('{local}', c.dados.local || 'a sede') + (c.dados.imagem && !String(c.dados.imagem).startsWith('data:') ? '\n\n' + c.dados.imagem : '');
  const gravar = async (nd: Record<string, any>) => { setD(nd); try { await salvar(u, { ...c, dados: nd }); } catch (e) { flash(errMsg(e), true); } };
  const env = d.enviados ?? {}; const resp = d.respostas ?? {};
  return (
    <Modal titulo={c.dados.titulo} onClose={onClose} largo base={<button className="btn" onClick={onClose}>Fechar</button>}>
      <div className="msg-resumo"><span className="tag">{Object.keys(env).length} enviados</span><span className="tag verde">{Object.values(resp).filter((r) => r === 'sim').length} confirmados</span><span className="tag vermelho">{Object.values(resp).filter((r) => r === 'nao').length} não vão</span></div>
      <div className="crm-busca"><Search size={15} /><input placeholder="Buscar associado ou unidade" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="lista-simples" style={{ marginTop: 8 }}>
        {ativos.map((a) => (
          <div key={a.id} className="msg-linha">
            <span style={{ flex: 1, minWidth: 0 }}><b>{a.graduacao} {nomeCurto(a)}</b> <small className="muted">· {a.unidade}</small>
              <small className={'msg-status ' + (env[a.id] ? 'ok' : 'pendente')}>{env[a.id] ? `Enviado ${fmtDate(env[a.id])}` : 'Não enviado'}{resp[a.id] ? ` · ${resp[a.id] === 'sim' ? 'Confirmou' : 'Não vai'}` : ''}</small></span>
            <span className="msg-acoes">
              <a className={'btn peq ' + (env[a.id] ? '' : 'primario')} href={waLink(a.telefone, texto(a))} target="_blank" rel="noreferrer" onClick={() => gravar({ ...d, enviados: { ...env, [a.id]: new Date().toISOString() } })}><MessageCircle size={14} /> {env[a.id] ? 'Reenviar' : 'Enviar'}</a>
              <button className={'btn peq' + (resp[a.id] === 'sim' ? ' primario' : '')} onClick={() => gravar({ ...d, respostas: { ...resp, [a.id]: 'sim' } })}>Vai</button>
              <button className={'btn peq' + (resp[a.id] === 'nao' ? ' perigo' : '')} onClick={() => gravar({ ...d, respostas: { ...resp, [a.id]: 'nao' } })}>Não vai</button>
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

/* =================== 3. CAPTAÇÃO =================== */
const ORIGENS = ['Formulário do site', 'Indicação de associado', 'Evento / QR Code', 'Ex-associado (reativação)', 'Contato espontâneo'];
const FUNIL: Record<string, [string, string]> = { novo: ['Novo', 'ouro'], contato: ['Contato feito', 'azul'], interessado: ['Interessado', 'laranja'], filiado: ['Filiado', 'verde'], sem_interesse: ['Sem interesse', ''] };

function Captacao({ u, itens }: { u: UsuarioEquipe; itens: ItemImpl[] }) {
  const [novo, setNovo] = useState<Record<string, any> | null>(null);
  const [filtro, setFiltro] = useState('todos');
  const lista = itens.filter((i) => filtro === 'todos' || i.status === filtro);
  const convite = (d: Record<string, any>) => `Olá, ${String(d.nome).split(' ')[0]}! Aqui é da ASPRA-MS, a associação dos praças da PM e do Corpo de Bombeiros de MS. ${d.indicado_por ? d.indicado_por + ' indicou você. ' : ''}Posso te contar os benefícios de ser associado (jurídico, descontos em parceiros e representação)?`;
  const mover = async (i: ItemImpl, status: string) => { try { await salvar(u, { ...i, status }); } catch (e) { flash(errMsg(e), true); } };
  return (
    <>
      <div className="impl-aviso"><ShieldCheck size={16} /> Entram aqui só pessoas que <b>pediram ou autorizaram</b> o contato (site, indicação, evento) e ex-associados. Coletar dados de policiais e bombeiros em sites públicos para oferta não é permitido pela LGPD e expõe a segurança deles.</div>
      <div className="impl-topo">
        <div className="seg">{['todos', ...Object.keys(FUNIL)].map((s) => <button key={s} className={filtro === s ? 'ativo' : ''} onClick={() => setFiltro(s)}>{s === 'todos' ? 'Todos' : FUNIL[s][0]} ({s === 'todos' ? itens.length : itens.filter((i) => i.status === s).length})</button>)}</div>
        <button className="btn primario" onClick={() => setNovo({ origem: ORIGENS[1], corporacao: 'PMMS', consentimento: false })}><Plus size={16} /> Novo contato</button>
      </div>
      <div className="lista-simples bloco" style={{ padding: '4px 16px' }}>
        {lista.map((i) => (
          <div key={i.id} className="msg-linha">
            <span style={{ flex: 1, minWidth: 0 }}><b>{i.dados.graduacao} {i.dados.nome}</b> <small className="muted">· {i.dados.corporacao} {i.dados.unidade}</small>
              <small className="muted" style={{ display: 'block' }}>{i.dados.origem}{i.dados.indicado_por ? ' · indicado por ' + i.dados.indicado_por : ''} · {i.dados.telefone ? maskPhone(i.dados.telefone) : 'sem celular'}</small></span>
            <span className="msg-acoes">
              <select aria-label="Etapa" value={i.status} onChange={(e) => mover(i, e.target.value)}>{Object.entries(FUNIL).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select>
              {i.dados.telefone && <a className="btn peq primario" href={waLink(i.dados.telefone, convite(i.dados))} target="_blank" rel="noreferrer" onClick={() => i.status === 'novo' && mover(i, 'contato')}><MessageCircle size={14} /> Convidar</a>}
            </span>
          </div>
        ))}
        {!lista.length && <p className="muted">Nenhum contato neste filtro.</p>}
      </div>
      {novo && (
        <Modal titulo="Novo contato para captação" onClose={() => setNovo(null)} base={<button className="btn primario" onClick={async () => {
          if (!novo.nome?.trim()) return flash('Informe o nome.', true);
          if (!novo.consentimento) return flash('Confirme que a pessoa autorizou o contato.', true);
          await salvar(u, { modulo: 'captacao', status: 'novo', dados: { ...novo, consentimento_em: new Date().toISOString() } }); setNovo(null); flash('Contato incluído.');
        }}>Salvar</button>}>
          <div className="grade">
            <div className="grade g2"><Campo label="Nome"><input value={novo.nome ?? ''} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} /></Campo><Campo label="Celular / WhatsApp"><input type="tel" value={novo.telefone ?? ''} onChange={(e) => setNovo({ ...novo, telefone: e.target.value.replace(/\D/g, '') })} /></Campo></div>
            <div className="grade g3"><Campo label="Graduação"><input value={novo.graduacao ?? ''} onChange={(e) => setNovo({ ...novo, graduacao: e.target.value })} /></Campo><Campo label="Corporação"><select value={novo.corporacao} onChange={(e) => setNovo({ ...novo, corporacao: e.target.value })}><option>PMMS</option><option>CBMMS</option></select></Campo><Campo label="Unidade"><input value={novo.unidade ?? ''} onChange={(e) => setNovo({ ...novo, unidade: e.target.value })} /></Campo></div>
            <div className="grade g2"><Campo label="Origem"><select value={novo.origem} onChange={(e) => setNovo({ ...novo, origem: e.target.value })}>{ORIGENS.map((o) => <option key={o}>{o}</option>)}</select></Campo><Campo label="Indicado por"><input value={novo.indicado_por ?? ''} onChange={(e) => setNovo({ ...novo, indicado_por: e.target.value })} /></Campo></div>
            <label className="check"><input type="checkbox" checked={!!novo.consentimento} onChange={(e) => setNovo({ ...novo, consentimento: e.target.checked })} /> A pessoa autorizou receber contato da ASPRA-MS</label>
          </div>
        </Modal>
      )}
    </>
  );
}

/* =================== 4. SORTEIOS (com Pix) =================== */
function crc16(s: string) {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, '');
/** Pix copia e cola (BR Code estático) com valor e identificador. */
export function pixCopiaECola(chave: string, valor: number, nome: string, cidade: string, txid: string) {
  const f = (id: string, v: string) => id + String(v.length).padStart(2, '0') + v;
  const conta = f('00', 'br.gov.bcb.pix') + f('01', chave.trim());
  const p = f('00', '01') + f('26', conta) + f('52', '0000') + f('53', '986') + f('54', valor.toFixed(2)) + f('58', 'BR') + f('59', semAcento(nome).slice(0, 25)) + f('60', semAcento(cidade).slice(0, 15)) + f('62', f('05', semAcento(txid).replace(/ /g, '').slice(0, 25) || '***')) + '6304';
  return p + crc16(p);
}

function Sorteios({ u, itens }: { u: UsuarioEquipe; itens: ItemImpl[] }) {
  const [novo, setNovo] = useState<Record<string, any> | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const atual = itens.find((i) => i.id === aberto);
  return (
    <>
      <div className="impl-aviso"><ShieldCheck size={16} /> Rifa e sorteio com venda de números precisam de <b>autorização da Secretaria de Prêmios e Apostas (Ministério da Fazenda)</b>; sem ela é contravenção (Decreto-Lei 3.688/41, art. 51). Registre o número da autorização antes de vender.</div>
      <div className="impl-topo"><b>Sorteios</b><button className="btn primario" onClick={() => setNovo({ valor: 10, quantidade: 100, data: todayIso(), chave: '', cidade: 'Campo Grande' })}><Plus size={16} /> Novo sorteio</button></div>
      <div className="impl-grade">
        {itens.map((s) => {
          const nums = Object.values(s.dados.numeros ?? {}) as any[];
          const pagos = nums.filter((n) => n.pago).length;
          return (
            <button key={s.id} className="bloco impl-card" onClick={() => setAberto(s.id)}>
              <span className="impl-card-ic"><Ticket size={26} /></span>
              <span className="impl-card-corpo"><b>{s.dados.titulo}</b><small className="muted">Prêmio: {s.dados.premio} · sorteio {fmtDate(s.dados.data)}</small><small><b>{pagos}</b> pagos de {s.dados.quantidade} · {fmtMoney(pagos * Number(s.dados.valor))} arrecadado</small>{s.dados.resultado && <span className="tag verde">Sorteado: nº {s.dados.resultado.numero}</span>}</span>
            </button>
          );
        })}
        {!itens.length && <p className="muted">Nenhum sorteio.</p>}
      </div>
      {novo && (
        <Modal titulo="Novo sorteio" onClose={() => setNovo(null)} base={<button className="btn primario" onClick={async () => {
          if (!novo.titulo || !novo.premio || !novo.chave) return flash('Preencha título, prêmio e chave Pix.', true);
          await salvar(u, { modulo: 'sorteios', status: 'ativo', dados: { ...novo, valor: Number(novo.valor), quantidade: Math.min(500, Math.max(10, Number(novo.quantidade))), numeros: {} } }); setNovo(null); flash('Sorteio criado.');
        }}>Criar</button>}>
          <div className="grade">
            <Campo label="Título"><input value={novo.titulo ?? ''} placeholder="Ex.: Sorteio da Festa de Fim de Ano" onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} /></Campo>
            <Campo label="Prêmio"><input value={novo.premio ?? ''} onChange={(e) => setNovo({ ...novo, premio: e.target.value })} /></Campo>
            <div className="grade g3"><Campo label="Valor do número (R$)"><input type="number" min="1" step="0.5" value={novo.valor} onChange={(e) => setNovo({ ...novo, valor: e.target.value })} /></Campo><Campo label="Quantidade de números"><input type="number" min="10" max="500" value={novo.quantidade} onChange={(e) => setNovo({ ...novo, quantidade: e.target.value })} /></Campo><Campo label="Data do sorteio"><input type="date" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></Campo></div>
            <div className="grade g2"><Campo label="Chave Pix da ASPRA-MS"><input value={novo.chave} onChange={(e) => setNovo({ ...novo, chave: e.target.value })} /></Campo><Campo label="Nº da autorização"><input value={novo.autorizacao ?? ''} placeholder="Certificado / processo" onChange={(e) => setNovo({ ...novo, autorizacao: e.target.value })} /></Campo></div>
          </div>
        </Modal>
      )}
      {atual && <SorteioNumeros u={u} s={atual} onClose={() => setAberto(null)} />}
    </>
  );
}

function SorteioNumeros({ u, s, onClose }: { u: UsuarioEquipe; s: ItemImpl; onClose: () => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const [comprador, setComprador] = useState({ nome: '', telefone: '' });
  const [qr, setQr] = useState('');
  const numeros: Record<string, any> = s.dados.numeros ?? {};
  const pix = sel ? pixCopiaECola(s.dados.chave, Number(s.dados.valor), 'ASPRA MS', s.dados.cidade || 'Campo Grande', `SORT${s.id.slice(0, 6)}N${sel}`) : '';
  useEffect(() => { if (pix) QRCode.toDataURL(pix, { margin: 1, width: 220 }).then(setQr).catch(() => setQr('')); }, [pix]);
  const gravar = (nums: Record<string, any>, extra: Record<string, any> = {}) => salvar(u, { ...s, dados: { ...s.dados, numeros: nums, ...extra } }).catch((e) => flash(errMsg(e), true));
  const reservar = () => { if (!sel || !comprador.nome.trim()) return flash('Informe o nome do comprador.', true); gravar({ ...numeros, [sel]: { ...comprador, pago: false, em: new Date().toISOString() } }); };
  const pagar = (n: number) => gravar({ ...numeros, [n]: { ...numeros[n], pago: true, pago_em: new Date().toISOString(), conferido_por: u.nome } });
  const liberar = (n: number) => { const c = { ...numeros }; delete c[n]; gravar(c); setSel(null); };
  const sortear = () => {
    const pagos = Object.keys(numeros).filter((k) => numeros[k].pago).map(Number);
    if (!pagos.length) return flash('Nenhum número pago.', true);
    if (!confirm(`Sortear entre ${pagos.length} números pagos? O resultado fica registrado.`)) return;
    const r = new Uint32Array(1); crypto.getRandomValues(r);
    const numero = pagos[r[0] % pagos.length];
    gravar(numeros, { resultado: { numero, nome: numeros[numero].nome, em: new Date().toISOString(), por: u.nome, entre: pagos.length } });
  };
  const n = sel ? numeros[sel] : null;
  return (
    <Modal titulo={s.dados.titulo} onClose={onClose} largo base={<>{!s.dados.resultado && aprova(u) && <button className="btn primario" onClick={sortear}><Dices size={15} /> Sortear agora</button>}<button className="btn" onClick={onClose}>Fechar</button></>}>
      {s.dados.resultado && <p className="impl-aviso ok">Sorteado o nº <b>{s.dados.resultado.numero}</b> ({s.dados.resultado.nome}) em {fmtDate(s.dados.resultado.em)} por {s.dados.resultado.por}, entre {s.dados.resultado.entre} números pagos.</p>}
      <p className="muted peq-txt" style={{ marginTop: 0 }}>{fmtMoney(Number(s.dados.valor))} por número · Prêmio: {s.dados.premio}{s.dados.autorizacao ? ' · Autorização ' + s.dados.autorizacao : ' · sem autorização registrada'}</p>
      <div className="rifa-grade">
        {Array.from({ length: Number(s.dados.quantidade) }, (_, k) => k + 1).map((k) => (
          <button key={k} className={'rifa-num' + (numeros[k]?.pago ? ' pago' : numeros[k] ? ' reservado' : '') + (sel === k ? ' sel' : '')} onClick={() => { setSel(k); setComprador({ nome: '', telefone: '' }); }}>{k}</button>
        ))}
      </div>
      <div className="msg-resumo" style={{ marginTop: 8 }}><span className="tag">Livre</span><span className="tag ouro">Reservado (aguardando Pix)</span><span className="tag verde">Pago</span></div>
      {sel && (
        <div className="bloco rifa-detalhe">
          <h3 style={{ margin: '0 0 8px' }}>Número {sel}</h3>
          {!n ? (
            <div className="grade g3"><Campo label="Comprador"><input value={comprador.nome} onChange={(e) => setComprador({ ...comprador, nome: e.target.value })} /></Campo><Campo label="Celular"><input type="tel" value={comprador.telefone} onChange={(e) => setComprador({ ...comprador, telefone: e.target.value.replace(/\D/g, '') })} /></Campo><button className="btn primario" style={{ alignSelf: 'end' }} onClick={reservar}>Reservar</button></div>
          ) : (
            <div className="rifa-pix">
              {qr && !n.pago && <img src={qr} alt="QR Code Pix" />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ marginTop: 0 }}><b>{n.nome}</b>{n.telefone ? ' · ' + maskPhone(n.telefone) : ''}<br /><span className={'tag ' + (n.pago ? 'verde' : 'ouro')}>{n.pago ? `Pago · conferido por ${n.conferido_por}` : 'Aguardando Pix'}</span></p>
                {!n.pago && <>
                  <code className="pix-code">{pix}</code>
                  <div className="linha" style={{ gap: 6, marginTop: 8 }}>
                    <button className="btn peq" onClick={() => navigator.clipboard?.writeText(pix).then(() => flash('Pix copia e cola copiado.'))}><Copy size={14} /> Copiar Pix</button>
                    {n.telefone && <a className="btn peq" href={waLink(n.telefone, `Olá, ${n.nome.split(' ')[0]}! Seu número ${sel} do ${s.dados.titulo} está reservado. Valor ${fmtMoney(Number(s.dados.valor))}. Pix copia e cola:\n${pix}`)} target="_blank" rel="noreferrer"><MessageCircle size={14} /> Mandar Pix</a>}
                    <button className="btn peq primario" onClick={() => pagar(sel)}><Check size={14} /> Confirmar pagamento</button>
                    <button className="btn peq perigo" onClick={() => liberar(sel)}><X size={14} /> Liberar</button>
                  </div>
                </>}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

/* =================== 5. ÁLBUNS =================== */
function Albuns({ u, itens }: { u: UsuarioEquipe; itens: ItemImpl[] }) {
  const [novo, setNovo] = useState<Record<string, any> | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  const atual = itens.find((i) => i.id === aberto);
  return (
    <>
      <div className="impl-topo"><b>Álbuns de eventos</b><button className="btn primario" onClick={() => setNovo({ data: todayIso() })}><Plus size={16} /> Novo álbum</button></div>
      <div className="impl-grade">
        {itens.map((a) => (
          <button key={a.id} className="bloco impl-card" onClick={() => setAberto(a.id)}>
            {a.dados.fotos?.[0] ? <img src={a.dados.fotos[0]} alt="" /> : <span className="impl-card-ic"><Images size={26} /></span>}
            <span className="impl-card-corpo"><b>{a.dados.titulo}</b><small className="muted">{fmtDate(a.dados.data)} · {(a.dados.fotos ?? []).length} foto(s){a.dados.link ? ' · + pasta externa' : ''}</small></span>
          </button>
        ))}
        {!itens.length && <p className="muted">Nenhum álbum.</p>}
      </div>
      {novo && (
        <Modal titulo="Novo álbum" onClose={() => setNovo(null)} base={<button className="btn primario" onClick={async () => { if (!novo.titulo) return flash('Dê um nome ao álbum.', true); await salvar(u, { modulo: 'albuns', status: 'ativo', dados: { ...novo, fotos: [] } }); setNovo(null); }}>Criar</button>}>
          <div className="grade">
            <Campo label="Nome do álbum"><input value={novo.titulo ?? ''} placeholder="Ex.: Festa da Garrucha 2026" onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} /></Campo>
            <Campo label="Data do evento"><input type="date" value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></Campo>
            <Campo label="Pasta com todas as fotos (Google Drive, opcional)" dica="Para muitas fotos ou vídeos, guarde no Drive e cole o link: não gera custo no sistema."><input type="url" value={novo.link ?? ''} onChange={(e) => setNovo({ ...novo, link: e.target.value })} /></Campo>
          </div>
        </Modal>
      )}
      {atual && <AlbumFotos u={u} a={atual} onClose={() => setAberto(null)} />}
    </>
  );
}

function AlbumFotos({ u, a, onClose }: { u: UsuarioEquipe; a: ItemImpl; onClose: () => void }) {
  const [busy, setBusy] = useState('');
  const [foto, setFoto] = useState<string | null>(null);
  const fotos: string[] = a.dados.fotos ?? [];
  const enviar = async (files: FileList | null) => {
    if (!files?.length) return;
    const lista = [...files].slice(0, 30);
    const novas: string[] = [];
    for (const [k, f] of lista.entries()) {
      setBusy(`${k + 1}/${lista.length}`);
      try { novas.push(await uploadImagem(await compressImage(f, 1600, 0.8), 'albuns')); } catch (e) { flash(errMsg(e), true); }
    }
    try { await salvar(u, { ...a, dados: { ...a.dados, fotos: [...fotos, ...novas] } }); flash(`${novas.length} foto(s) adicionada(s).`); } catch (e) { flash(errMsg(e), true); }
    setBusy('');
  };
  return (
    <Modal titulo={a.dados.titulo} onClose={onClose} largo base={<>
      <label className="btn primario"><ImagePlus size={15} /> {busy ? 'Enviando ' + busy + '…' : 'Adicionar fotos'}<input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={(e) => enviar(e.target.files)} /></label>
      <button className="btn" onClick={onClose}>Fechar</button>
    </>}>
      <p className="muted peq-txt" style={{ marginTop: 0 }}>{fmtDate(a.dados.data)} · {fotos.length} foto(s) · até 30 por vez, reduzidas automaticamente.{a.dados.link && <> · <a href={a.dados.link} target="_blank" rel="noreferrer">Abrir pasta completa</a></>}</p>
      <div className="album-grade">{fotos.map((f, k) => <button key={k} onClick={() => setFoto(f)}><img src={f} alt={`Foto ${k + 1}`} loading="lazy" /></button>)}</div>
      {!fotos.length && <p className="muted">Nenhuma foto ainda.</p>}
      {foto && <div className="album-cheia" onClick={() => setFoto(null)}><img src={foto} alt="" /><a className="btn" href={foto} download onClick={(e) => e.stopPropagation()}>Baixar</a></div>}
    </Modal>
  );
}

/* ---------------- upload simples de imagem ---------------- */
function UploadImagem({ pasta, valor, onChange }: { pasta: string; valor?: string; onChange: (v: string | undefined) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Campo label="Imagem (opcional)">
      {valor ? <div className="modelo-img"><img src={valor} alt="" /><button type="button" className="btn peq" onClick={() => onChange(undefined)}><X size={14} /> Remover</button></div> : (
        <label className="btn peq" style={{ justifySelf: 'start' }}><ImagePlus size={14} /> {busy ? 'Enviando…' : 'Escolher imagem'}<input type="file" accept="image/*" hidden disabled={busy} onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; setBusy(true); try { onChange(await uploadImagem(await compressImage(f, 1400, 0.82), pasta)); } catch (er) { flash(errMsg(er), true); } finally { setBusy(false); } }} /></label>
      )}
    </Campo>
  );
}

