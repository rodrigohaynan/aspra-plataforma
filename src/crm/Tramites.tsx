import { useMemo, useState } from 'react';
import { Check, Clock, FileText, Scale, Stamp, UserMinus, UserPlus, Wallet, X } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate } from '../lib/format';
import { DEMO, atualizar, emit, linkDocumento, useTable } from '../lib/store';
import { ehSecretaria, minhaVez, type Tramite } from '../lib/tramites';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

type Acao = { t: Tramite; tipo: 'juridico' | 'presidente' | 'financeiro' | 'cancelar' };

/** Inclusões e desfiliações: Secretaria → (Jurídico) → Presidente → Financeiro/Econsig. */
export function Tramites({ u }: { u: UsuarioEquipe }) {
  const { rows, loading } = useTable<Tramite>('tramites');
  const { rows: associados } = useTable<Associado>('associados');
  const porId = useMemo(() => new Map(associados.map((a) => [a.id, a])), [associados]);
  const minhas = rows.filter((t) => minhaVez(t, u));
  const [aba, setAba] = useState<'minhas' | 'andamento' | 'encerrados'>(minhas.length ? 'minhas' : 'andamento');
  const [acao, setAcao] = useState<Acao | null>(null);
  const lista = (aba === 'minhas' ? minhas : aba === 'andamento' ? rows.filter((t) => !['concluido', 'cancelado'].includes(t.etapa)) : rows.filter((t) => ['concluido', 'cancelado'].includes(t.etapa)))
    .sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  return (
    <>
      <Barra titulo="Inclusões e desfiliações" sub="Inclusão: o sócio já entra ativo e segue para assinatura do Presidente e inclusão no Econsig. Desfiliação: Jurídico confere demandas, Presidente assina e Financeiro exclui do Econsig." />
      <div className="seg" style={{ marginBottom: 14 }}>
        <button className={aba === 'minhas' ? 'ativo' : ''} onClick={() => setAba('minhas')}>Aguardando você{minhas.length ? ` (${minhas.length})` : ''}</button>
        <button className={aba === 'andamento' ? 'ativo' : ''} onClick={() => setAba('andamento')}>Em andamento</button>
        <button className={aba === 'encerrados' ? 'ativo' : ''} onClick={() => setAba('encerrados')}>Encerrados</button>
      </div>
      {loading && !rows.length ? <p className="muted">Carregando…</p> : !lista.length ? <div className="bloco vazio">{aba === 'minhas' ? 'Nada aguardando você.' : 'Nenhum trâmite aqui.'}</div> : (
        <div className="grade" style={{ gap: 12 }}>
          {lista.map((t) => <Cartao key={t.id} t={t} u={u} a={porId.get(t.associado_id)} onAcao={(tipo) => setAcao({ t, tipo })} />)}
        </div>
      )}
      {acao && <AcaoTramite acao={acao} u={u} onClose={() => setAcao(null)} />}
    </>
  );
}

function Passo({ ok, titulo, quem, em, extra, pendente }: { ok: boolean; titulo: string; quem?: string | null; em?: string | null; extra?: string | null; pendente?: boolean }) {
  return (
    <li className={ok ? 'ok' : pendente ? 'agora' : ''}>
      {ok ? <Check size={14} /> : <Clock size={14} />}
      <span><b>{titulo}</b>{ok ? ` · ${quem ?? '—'}${em ? ' em ' + fmtDate(em) : ''}` : pendente ? ' · pendente' : ' · aguardando etapa anterior'}{extra ? <><br /><small>{extra}</small></> : null}</span>
    </li>
  );
}

function Cartao({ t, u, a, onAcao }: { t: Tramite; u: UsuarioEquipe; a?: Associado; onAcao: (tipo: Acao['tipo']) => void }) {
  const vez = minhaVez(t, u);
  const desf = t.tipo === 'desfiliacao';
  const ficha = t.dados?.ficha || (!desf ? a?.ficha_filiacao : a?.ficha_desfiliacao);
  const aberto = !['concluido', 'cancelado'].includes(t.etapa);
  return (
    <div className="bloco tramite">
      <div className="linha" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <span className={'tag ' + (desf ? 'vermelho' : 'verde')}>{desf ? <><UserMinus size={12} /> Desfiliação</> : <><UserPlus size={12} /> Inclusão</>}</span>{' '}
          {t.etapa === 'concluido' && <span className="tag verde">Concluído</span>}{t.etapa === 'cancelado' && <span className="tag cinza">Cancelado</span>}
          <h3 style={{ margin: '6px 0 2px' }}>{t.associado_nome}</h3>
          {!desf && t.indicado_por && <div><span className="tag ouro">Indicado por {t.indicado_por}</span></div>}
          <small className="muted">{[a?.graduacao, a?.matricula && 'Mat. ' + a.matricula].filter(Boolean).join(' · ')}{desf && t.dados?.motivo ? ` · Motivo: ${t.dados.motivo}` : ''}</small>
        </div>
        {ficha && <button className="btn peq" onClick={async () => { try { window.open(await linkDocumento(ficha), '_blank', 'noopener'); } catch (e) { flash(errMsg(e), true); } }}><FileText size={14} /> Ficha</button>}
      </div>
      <ol className="tramite-passos">
        <Passo ok titulo={desf ? 'Pedido registrado (Secretaria)' : 'Incluído pela Secretaria'} quem={t.criado_por} em={t.criado_em} />
        {desf && <Passo ok={!!t.juridico_em} pendente={t.etapa === 'juridico'} titulo="Conferência jurídica" quem={t.juridico_por} em={t.juridico_em} extra={t.juridico_parecer ? (t.juridico_parecer === 'sem_demandas' ? 'Sem demandas jurídicas em andamento.' : 'COM demandas em andamento: ' + (t.juridico_obs ?? '')) : null} />}
        <Passo ok={!!t.presidente_em} pendente={aberto && !t.presidente_em && (!desf || !!t.juridico_em)} titulo="Assinatura do Presidente" quem={t.presidente_por} em={t.presidente_em} extra={t.presidente_obs} />
        <Passo ok={!!t.financeiro_em} pendente={aberto && !t.financeiro_em && (!desf || !!t.presidente_em)} titulo={desf ? 'Exclusão do Econsig (Financeiro)' : 'Inclusão no Econsig (Financeiro)'} quem={t.financeiro_por} em={t.financeiro_em} extra={t.financeiro_obs} />
      </ol>
      {t.etapa === 'cancelado' && <p className="erro peq-txt">Cancelado por {t.cancelado_por}: {t.motivo_cancelamento}</p>}
      {aberto && (vez || (ehSecretaria(u) && !t.presidente_em)) && (
        <div className="linha" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {vez === 'juridico' && <button className="btn peq primario" onClick={() => onAcao('juridico')}><Scale size={14} /> Conferir demandas</button>}
          {vez === 'presidente' && <button className="btn peq primario" onClick={() => onAcao('presidente')}><Stamp size={14} /> Assinar</button>}
          {vez === 'financeiro' && <button className="btn peq primario" onClick={() => onAcao('financeiro')}><Wallet size={14} /> {desf ? 'Excluído do Econsig' : 'Incluído no Econsig'}</button>}
          {ehSecretaria(u) && !t.presidente_em && <button className="btn peq" onClick={() => onAcao('cancelar')}><X size={14} /> Cancelar</button>}
        </div>
      )}
    </div>
  );
}

function AcaoTramite({ acao, u, onClose }: { acao: Acao; u: UsuarioEquipe; onClose: () => void }) {
  const { t, tipo } = acao;
  const desf = t.tipo === 'desfiliacao';
  const [obs, setObs] = useState('');
  const [parecer, setParecer] = useState<'sem_demandas' | 'com_demandas'>('sem_demandas');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const agora = new Date().toISOString();
  const ok = async () => {
    setErro('');
    if (tipo === 'cancelar' && obs.trim().length < 3) return setErro('Informe o motivo do cancelamento.');
    if (tipo === 'juridico' && parecer === 'com_demandas' && obs.trim().length < 3) return setErro('Descreva as demandas em andamento.');
    setBusy(true);
    try {
      if (tipo === 'juridico') await atualizar('tramites', t.id, { juridico_parecer: parecer, juridico_obs: obs.trim() || null, juridico_por: u.nome, juridico_em: agora, etapa: 'presidente' });
      else if (tipo === 'presidente') await atualizar('tramites', t.id, { presidente_em: agora, presidente_por: u.nome, presidente_obs: obs.trim() || null, etapa: t.financeiro_em ? 'concluido' : 'financeiro' });
      else if (tipo === 'financeiro') await atualizar('tramites', t.id, { financeiro_em: agora, financeiro_por: u.nome, financeiro_obs: obs.trim() || null, etapa: t.presidente_em ? 'concluido' : 'presidente' });
      else await atualizar('tramites', t.id, { etapa: 'cancelado', motivo_cancelamento: obs.trim(), cancelado_por: u.nome, cancelado_em: agora });
      if (tipo === 'presidente' && desf) { if (DEMO) await atualizar('associados', t.associado_id, { situacao: 'desligado', desfiliado_em: t.dados?.data || agora.slice(0, 10), motivo_desfiliacao: t.dados?.motivo ?? null, ficha_desfiliacao: t.dados?.ficha ?? null }); else emit('associados'); }
      flash(tipo === 'cancelar' ? 'Trâmite cancelado.' : tipo === 'presidente' ? (desf ? 'Desfiliação assinada. O sócio passou a desligado e segue para o Financeiro.' : 'Inclusão assinada.') : tipo === 'juridico' ? 'Conferência registrada. Segue para o Presidente.' : 'Econsig registrado.');
      onClose();
    } catch (e) { setErro(errMsg(e)); } finally { setBusy(false); }
  };
  const titulo = tipo === 'juridico' ? 'Conferência jurídica' : tipo === 'presidente' ? 'Assinatura do Presidente' : tipo === 'financeiro' ? (desf ? 'Exclusão do Econsig' : 'Inclusão no Econsig') : 'Cancelar trâmite';
  return (
    <Modal titulo={titulo} onClose={() => !busy && onClose()} base={<><button className="btn" onClick={onClose} disabled={busy}>Voltar</button><button className={'btn ' + (tipo === 'cancelar' ? 'perigo' : 'primario')} onClick={ok} disabled={busy}>{busy ? 'Salvando…' : tipo === 'presidente' ? 'Assinar' : tipo === 'cancelar' ? 'Cancelar trâmite' : 'Confirmar'}</button></>}>
      <div className="grade">
        <p style={{ margin: 0 }}><b>{t.associado_nome}</b> · {desf ? 'desfiliação' : 'inclusão no quadro de sócios'}</p>
        {tipo === 'juridico' && <>
          <label className="check"><input type="radio" checked={parecer === 'sem_demandas'} onChange={() => setParecer('sem_demandas')} /><span>Não há demandas jurídicas em andamento</span></label>
          <label className="check"><input type="radio" checked={parecer === 'com_demandas'} onChange={() => setParecer('com_demandas')} /><span>Há demandas jurídicas em andamento</span></label>
        </>}
        {tipo === 'presidente' && <p className="muted peq-txt" style={{ margin: 0 }}>Ao assinar, fica registrado eletronicamente que o Presidente {u.nome} deferiu {desf ? 'a desfiliação. O sócio passa a desligado e segue para o Financeiro excluir do Econsig.' : 'a inclusão, para fins de regularização.'}</p>}
        {tipo === 'financeiro' && <p className="muted peq-txt" style={{ margin: 0 }}>Confirme que o desconto foi {desf ? 'excluído do' : 'incluído no'} Econsig.{!desf && t.indicado_por ? ` Indicação de ${t.indicado_por}: a bonificação fica em Gestão financeira → Indicações.` : ''}</p>}
        <Campo label={tipo === 'cancelar' ? 'Motivo *' : tipo === 'juridico' && parecer === 'com_demandas' ? 'Quais demandas? *' : 'Observação (opcional)'}><textarea rows={3} maxLength={800} value={obs} onChange={(e) => setObs(e.target.value)} /></Campo>
        {erro && <div className="erro">{erro}</div>}
      </div>
    </Modal>
  );
}
