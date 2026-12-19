import { useEffect, useMemo, useState } from 'react';
import { Cake, CheckCircle2, Copy, Eye, ImagePlus, Send } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { compressImage, errMsg, fmtDate, fmtTime, onlyDigits, todayIso } from '../lib/format';
import { save, uploadImagem, useTable } from '../lib/store';
import { podeEditar } from '../lib/auth';
import { editaArteAniversario } from '../lib/aniversarios';
import { desenharArte, gerarArteAniversario, type ArteConfig } from '../lib/arteAniversario';
import { proximosSemExpediente, semExpediente, somarDias } from '../lib/feriados';
import type { Associado, EnvioMensagem, Modelo, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const ehCelular = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const ANO = () => todayIso().slice(0, 4);
/** Na arte vai o nome completo (sem graduação, que pode estar desatualizada). */
const nomeArte = (a: Associado) => a.nome.trim().toUpperCase();
const diaMes = (d: string) => d.slice(8, 10) + '/' + d.slice(5, 7);
const TEXTO_PADRAO = 'Olá, {nome}! 🎉 A ASPRA-MS deseja a você um feliz aniversário, com muita saúde, paz e conquistas. União e Justiça!';

function preencher(t: string, a: Associado, dia: string) {
  return t.replaceAll('{nome}', a.nome_guerra || a.nome.split(' ')[0]).replaceAll('{graduacao}', a.graduacao ?? '').replaceAll('{data}', diaMes(dia)).replace(/\s{2,}/g, ' ').trim();
}

export function Aniversarios({ u }: { u: UsuarioEquipe }) {
  const { rows: assoc } = useTable<Associado>('associados');
  const { rows: modelos } = useTable<Modelo>('modelos');
  const { rows: envios } = useTable<EnvioMensagem>('mensagens_envios');
  const envia = podeEditar(u, 'mensagens');
  const edita = editaArteAniversario(u);
  const [aba, setAba] = useState<'envio' | 'layout'>(envia ? 'envio' : 'layout');
  const modelo = modelos.find((m) => m.tipo === 'aniversario');
  const cfg: ArteConfig = modelo?.arte ?? {};
  const hoje = todayIso();
  const antecipar = semExpediente(hoje) ? [] : proximosSemExpediente(hoje);
  const ativos = assoc.filter((a) => a.nascimento && !['falecido', 'desligado'].includes(a.situacao));
  const doDia = (d: string) => ativos.filter((a) => a.nascimento!.slice(5, 10) === d.slice(5, 10));
  const enviado = (a: Associado) => envios.filter((e) => e.associado_id === a.id && e.tipo === 'aniversario' && e.referencia === ANO()).sort((x, y) => y.enviado_em.localeCompare(x.enviado_em))[0];
  // atrasados: últimos 7 dias, ainda sem envio neste ano
  const atrasados = useMemo(() => [1, 2, 3, 4, 5, 6, 7].map((n) => somarDias(hoje, -n)).filter((d) => d.slice(0, 4) === ANO()).flatMap((d) => doDia(d).map((a) => ({ a, dia: d }))).filter(({ a }) => !enviado(a)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ativos.length, envios.length, hoje]);
  const [ver, setVer] = useState<{ a: Associado; dia: string } | null>(null);

  const registrar = (a: Associado) => save('mensagens_envios', { associado_id: a.id, tipo: 'aniversario', referencia: ANO(), com_imagem: true, enviado_por: u.nome, enviado_em: new Date().toISOString() }, u.nome).catch((e) => flash(errMsg(e), true));

  const enviar = async (a: Associado, dia: string, antecipado: boolean) => {
    const ult = enviado(a);
    if (ult && !confirm(`Já enviado em ${fmtDate(ult.enviado_em)}. Enviar de novo?`)) return;
    const tel = onlyDigits(a.telefone);
    if (tel.length < 10) return flash(`${a.nome} está sem WhatsApp no cadastro.`, true);
    const texto = preencher((antecipado && cfg.texto_antecipado) || modelo?.texto || TEXTO_PADRAO, a, dia);
    const arte = gerarArteAniversario(nomeArte(a), modelo?.imagem, cfg, diaMes(dia));
    try {
      if (ehCelular()) {
        const file = await arte;
        if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: texto }); } catch (e) { if ((e as Error)?.name !== 'AbortError') throw e; return; } }
        else { window.open(`https://wa.me/55${tel.replace(/^55/, '')}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener'); flash('Este celular não permite anexar a arte automaticamente: envie o texto e anexe a arte baixada.', true); }
      } else {
        // Computador com WhatsApp Web: a arte vai para a área de transferência e a conversa abre com o texto.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': arte.then((f) => f as Blob) })]);
        const url = `https://web.whatsapp.com/send?phone=55${tel.replace(/^55/, '')}&text=${encodeURIComponent(texto)}`;
        if (!window.open(url, 'aspra-whatsapp')) flash('Libere as janelas (pop-up) deste site para abrir o WhatsApp Web.', true);
        flash('Arte copiada. No WhatsApp Web: aperte Ctrl+V e depois Enter.');
      }
      await registrar(a);
    } catch (e) { flash('Não foi possível copiar a arte: ' + errMsg(e) + '. Use "Ver arte" e baixe a imagem.', true); }
  };

  const Linha = ({ a, dia, antecipado }: { a: Associado; dia: string; antecipado?: boolean }) => {
    const ult = enviado(a);
    return (
      <div className="lista-linha" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', padding: '8px 0', borderBottom: '1px solid var(--linha, #eee)' }}>
        <div style={{ flex: 1, minWidth: 180 }}>
          <b>{nomeArte(a)}</b> <small className="muted">· {diaMes(dia)}{a.telefone ? '' : ' · sem WhatsApp'}</small><br />
          {ult ? <small className="tag verde"><CheckCircle2 size={12} /> Enviado {fmtDate(ult.enviado_em)} às {fmtTime(ult.enviado_em)}{ult.enviado_por ? ' · ' + ult.enviado_por : ''}</small> : <small className="tag laranja">Não enviado</small>}
        </div>
        <button className="btn peq" onClick={() => setVer({ a, dia })}><Eye size={14} /> Ver arte</button>
        {envia && <button className="btn peq primario" onClick={() => enviar(a, dia, !!antecipado)}>{ehCelular() ? <Send size={14} /> : <Copy size={14} />} Enviar</button>}
      </div>
    );
  };

  return (
    <>
      <Barra titulo="Aniversários" sub="Arte e texto definidos pela Comunicação; a Secretaria envia pelo WhatsApp Web da ASPRA, sem custo." />
      <div className="seg" style={{ marginBottom: 14 }}>
        {envia && <button className={aba === 'envio' ? 'ativo' : ''} onClick={() => setAba('envio')}>Envio</button>}
        <button className={aba === 'layout' ? 'ativo' : ''} onClick={() => setAba('layout')}>Arte e texto{edita ? '' : ' (Comunicação)'}</button>
      </div>
      {aba === 'envio' && envia && (
        <div className="grade" style={{ gap: 16 }}>
          {!ehCelular() && <div className="bloco peq-txt" style={{ borderLeft: '4px solid var(--ouro, #d4a72c)' }}><b>Como enviar pelo computador:</b> deixe o WhatsApp Web da ASPRA aberto e conectado. Clique em <b>Enviar</b>: a arte é copiada e a conversa abre com o texto pronto. Lá, aperte <b>Ctrl+V</b> (a arte entra com o texto como legenda) e depois <b>Enter</b>.</div>}
          <div className="bloco">
            <h2><Cake size={16} style={{ verticalAlign: -2 }} /> Hoje · {diaMes(hoje)}{semExpediente(hoje) ? ` (${semExpediente(hoje)})` : ''}</h2>
            {doDia(hoje).map((a) => <Linha key={a.id} a={a} dia={hoje} />)}
            {!doDia(hoje).length && <div className="muted">Nenhum aniversariante hoje.</div>}
          </div>
          {antecipar.length > 0 && (
            <div className="bloco">
              <h2>Antecipar: {antecipar.map((d) => `${diaMes(d.dia)} (${d.motivo})`).join(', ')}</h2>
              <p className="muted peq-txt" style={{ marginTop: 0 }}>Não haverá expediente nesses dias. Envie hoje{cfg.texto_antecipado ? ', com o texto de envio antecipado' : ''}.</p>
              {antecipar.flatMap((d) => doDia(d.dia).map((a) => <Linha key={a.id + d.dia} a={a} dia={d.dia} antecipado />))}
              {!antecipar.some((d) => doDia(d.dia).length) && <div className="muted">Nenhum aniversariante nesses dias.</div>}
            </div>
          )}
          {atrasados.length > 0 && (
            <div className="bloco">
              <h2>Ficaram sem envio (últimos 7 dias)</h2>
              {atrasados.map(({ a, dia }) => <Linha key={a.id + dia} a={a} dia={dia} antecipado />)}
            </div>
          )}
        </div>
      )}
      {aba === 'layout' && <LayoutArte u={u} modelo={modelo} edita={edita} />}
      {ver && <Modal titulo={`Arte · ${nomeArte(ver.a)}`} onClose={() => setVer(null)}><Previa nome={nomeArte(ver.a)} base={modelo?.imagem} cfg={cfg} data={diaMes(ver.dia)} baixar /><p className="peq-txt" style={{ whiteSpace: 'pre-wrap' }}>{preencher(modelo?.texto || TEXTO_PADRAO, ver.a, ver.dia)}</p></Modal>}
    </>
  );
}

function Previa({ nome, base, cfg, data, baixar }: { nome: string; base?: string | null; cfg: ArteConfig; data?: string; baixar?: boolean }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let vivo = true;
    desenharArte(nome, base, cfg, data).then((c) => { if (vivo) setUrl(c.toDataURL('image/jpeg', 0.85)); }).catch((e) => flash(errMsg(e), true));
    return () => { vivo = false; };
  }, [nome, base, JSON.stringify(cfg), data]);
  return (
    <div style={{ textAlign: 'center' }}>
      {url ? <img src={url} alt="Prévia da arte" style={{ width: '100%', maxWidth: 360, borderRadius: 12, boxShadow: '0 2px 10px rgba(0,0,0,.15)' }} /> : <div className="muted">Gerando a arte…</div>}
      {baixar && url && <div style={{ marginTop: 8 }}><a className="btn peq" href={url} download={`aniversario-${nome.replace(/\W+/g, '-')}.jpg`}>Baixar arte</a></div>}
    </div>
  );
}

function LayoutArte({ u, modelo, edita }: { u: UsuarioEquipe; modelo?: Modelo; edita: boolean }) {
  const [f, setF] = useState<{ texto: string; imagem: string | null; arte: ArteConfig }>({ texto: modelo?.texto || TEXTO_PADRAO, imagem: modelo?.imagem ?? null, arte: { posicao: 'baixo', titulo: 'Feliz aniversário,', cor_nome: '#f2c94c', cor_faixa: '#06401f', faixa: true, mostrar_data: false, texto_antecipado: '', ...(modelo?.arte ?? {}) } });
  useEffect(() => { if (modelo) setF((x) => ({ ...x, texto: modelo.texto, imagem: modelo.imagem ?? null, arte: { ...x.arte, ...(modelo.arte ?? {}) } })); }, [modelo?.id]);
  const [busy, setBusy] = useState(false);
  const up = (a: Partial<ArteConfig>) => setF((x) => ({ ...x, arte: { ...x.arte, ...a } }));
  const salvar = async () => {
    setBusy(true);
    try {
      await save('modelos', { id: modelo?.id, tipo: 'aniversario', nome: modelo?.nome || 'Aniversário', texto: f.texto.trim() || TEXTO_PADRAO, imagem: f.imagem, arte: { ...f.arte, texto_antecipado: f.arte.texto_antecipado?.trim() || '' } }, u.nome);
      flash('Arte e texto de aniversário salvos. A Secretaria já envia com este layout.');
    } catch (e) { flash(errMsg(e), true); } finally { setBusy(false); }
  };
  return (
    <div className="grade g2" style={{ alignItems: 'start' }}>
      <div className="bloco"><h2>Prévia</h2><Previa nome="JOSÉ CARLOS DA SILVA PEREIRA" base={f.imagem} cfg={f.arte} data="25/12" /></div>
      <fieldset className="bloco grade" disabled={!edita || busy} style={{ border: 0 }}>
        <h2>Arte e texto</h2>
        {!edita && <p className="muted peq-txt" style={{ margin: 0 }}>Definido pela Diretoria de Comunicação.</p>}
        <Campo label="Arte de fundo" dica="Envie o layout criado pela Comunicação (quadrado ou 4:5). Sem arte, usa o modelo verde com o brasão.">
          <div className="linha" style={{ gap: 6, flexWrap: 'wrap' }}>
            <label className="btn peq"><ImagePlus size={14} /> {f.imagem ? 'Trocar arte' : 'Enviar arte'}<input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setBusy(true); try { const url = await uploadImagem(await compressImage(file, 1350, 0.88), 'mensagens'); setF((x) => ({ ...x, imagem: url })); } catch (err) { flash(errMsg(err), true); } finally { setBusy(false); } }} /></label>
            {f.imagem && <button type="button" className="btn peq" onClick={() => setF((x) => ({ ...x, imagem: null }))}>Usar modelo padrão</button>}
          </div>
        </Campo>
        <div className="grade g2">
          <Campo label="Posição do nome"><select value={f.arte.posicao} onChange={(e) => up({ posicao: e.target.value as ArteConfig['posicao'] })}><option value="baixo">Embaixo</option><option value="centro">No meio</option><option value="topo">No topo</option></select></Campo>
          <Campo label="Frase acima do nome"><input maxLength={40} value={f.arte.titulo ?? ''} onChange={(e) => up({ titulo: e.target.value })} /></Campo>
          <Campo label="Cor do nome"><input type="color" value={f.arte.cor_nome} onChange={(e) => up({ cor_nome: e.target.value })} /></Campo>
          <Campo label="Cor da faixa"><input type="color" value={f.arte.cor_faixa} onChange={(e) => up({ cor_faixa: e.target.value })} /></Campo>
        </div>
        <label className="check"><input type="checkbox" checked={f.arte.faixa !== false} onChange={(e) => up({ faixa: e.target.checked })} /><span>Faixa colorida atrás do nome</span></label>
        <label className="check"><input type="checkbox" checked={!!f.arte.mostrar_data} onChange={(e) => up({ mostrar_data: e.target.checked })} /><span>Mostrar a data do aniversário</span></label>
        <Campo label="Texto da mensagem" dica="Use {nome} (nome de guerra) e {data}. Evite a graduação: pode estar desatualizada no cadastro."><textarea rows={4} maxLength={1000} value={f.texto} onChange={(e) => setF((x) => ({ ...x, texto: e.target.value }))} /></Campo>
        <Campo label="Texto para envio antecipado (opcional)" dica="Usado quando o aniversário cai em sábado, domingo ou feriado e a mensagem sai no último dia útil antes. Ex.: Neste {data} você completa mais um ano…"><textarea rows={3} maxLength={1000} value={f.arte.texto_antecipado ?? ''} onChange={(e) => up({ texto_antecipado: e.target.value })} /></Campo>
        {edita && <div className="linha" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn primario" onClick={salvar} disabled={busy}>{busy ? 'Salvando…' : 'Salvar'}</button></div>}
      </fieldset>
    </div>
  );
}
