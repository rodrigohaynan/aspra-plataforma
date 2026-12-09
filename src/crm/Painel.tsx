import { ArrowRight, Cake, Megaphone, Plus } from 'lucide-react';
import { Situacao } from '../components/ui';
import { podeVer } from '../lib/auth';
import { diaLocal, fmtDate, fmtTime, isBirthdayToday, todayIso, waLink } from '../lib/format';
import { href } from '../lib/router';
import { useTable } from '../lib/store';
import { SETORES, type Associado, type Evento, type Filiacao, type Modelo, type Noticia, type Oficio, type Parceiro, type UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

const CORES_AGENDA: Record<string, string> = { diretoria: '#06401f', secretaria: '#0d7a3c', juridico: '#7a4bd1', eventos: '#d9822b' };

export function Painel({ u }: { u: UsuarioEquipe }) {
  const { rows: assoc } = useTable<Associado>('associados');
  const { rows: fil } = useTable<Filiacao>('filiacoes');
  const { rows: ev } = useTable<Evento>('eventos');
  const { rows: par } = useTable<Parceiro>('parceiros');
  const { rows: ofi } = useTable<Oficio>('oficios');
  const { rows: not } = useTable<Noticia>('noticias');
  const { rows: mod } = useTable<Modelo>('modelos');
  const ativos = assoc.filter((a) => a.situacao === 'ativo').length;
  const inad = assoc.filter((a) => a.situacao === 'inadimplente');
  const pend = fil.filter((f) => f.status === 'recebida');
  const hoje = todayIso();
  const agendaHoje = ev.filter((e) => diaLocal(e.inicio) === hoje).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const niver = assoc.filter((a) => isBirthdayToday(a.nascimento));
  const em = (d?: string) => (d ? Math.ceil((new Date(d + 'T12:00:00').getTime() - Date.now()) / 864e5) : 999);
  const vencendo = par.filter((p) => p.ativo && em(p.contrato_fim) <= 60).sort((a, b) => em(a.contrato_fim) - em(b.contrato_fim));
  const prazos = ofi.filter((o) => o.status === 'enviado' && o.prazo_resposta && em(o.prazo_resposta) <= 7);
  const modNiver = mod.find((m) => m.tipo === 'aniversario');
  const porCorp = ['PMMS', 'CBMMS'].map((c) => [c, assoc.filter((a) => a.corporacao === c && a.situacao !== 'desligado').length] as const);
  const max = Math.max(1, ...porCorp.map(([, n]) => n));
  const h = new Date().getHours();
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const setor = SETORES.find((s) => s.id === u.setor)?.nome;

  return (
    <>
      <Barra titulo={`${saud}, ${u.nome.split(' ')[0]}`} sub={`${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${setor}`}>
        {podeVer(u, 'noticias') && (
          <a className="btn primario" href={href('/painel/noticias?nova=1')}>
            <Plus size={16} /> Nova notícia
          </a>
        )}
      </Barra>
      <div className="grade g4" style={{ marginBottom: 18 }}>
        <a className="kpi" href={href('/painel/associados')} style={{ textDecoration: 'none' }}>
          <small>Associados ativos</small>
          <b>{ativos}</b>
          <span style={{ color: 'var(--verde)' }}>{assoc.length} no cadastro único</span>
        </a>
        <a className="kpi" href={href('/painel/associados?s=inadimplente')} style={{ textDecoration: 'none' }}>
          <small>Inadimplentes</small>
          <b>{inad.length}</b>
          <span style={{ color: 'var(--vermelho)' }}>lista de cobrança pronta</span>
        </a>
        <a className="kpi" href={href('/painel/filiacoes')} style={{ textDecoration: 'none' }}>
          <small>Novas filiações</small>
          <b>{pend.length}</b>
          <span className="muted">aguardando aprovação</span>
        </a>
        <a className="kpi destaque-verde" href={href('/painel/mensagens')} style={{ textDecoration: 'none' }}>
          <small>Aniversariantes hoje</small>
          <b>{niver.length}</b>
          <span style={{ color: 'var(--verde)' }}>mensagem pronta no WhatsApp</span>
        </a>
      </div>
      <div className="grade" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 18 }}>
        <div className="grade" style={{ gap: 18 }}>
          <div className="bloco">
            <div className="bloco-titulo">
              <h2>Últimas filiações pelo site</h2>
              <a className="btn link" href={href('/painel/filiacoes')}>Aprovar <ArrowRight size={14} /></a>
            </div>
            <div className="tabela-wrap">
              <table className="tabela">
                <thead><tr><th>Nome</th><th>Unidade</th><th>Recebida</th><th>Documentos</th></tr></thead>
                <tbody>
                  {pend.slice(0, 5).map((f) => (
                    <tr key={f.id}>
                      <td><b>{f.graduacao} {f.nome}</b></td>
                      <td>{f.unidade}</td>
                      <td>{fmtDate(f.criado_em)}</td>
                      <td>{f.documento_foto ? <span className="tag verde">Completos</span> : <span className="tag laranja">Falta foto do doc.</span>}</td>
                    </tr>
                  ))}
                  {!pend.length && <tr><td colSpan={4} className="muted">Nenhuma filiação pendente.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
          <div className="bloco">
            <div className="bloco-titulo">
              <h2>Associados por corporação</h2>
              <div className="legenda-cores"><span><i style={{ background: 'var(--verde)' }} />Ativos e outros</span></div>
            </div>
            <div className="grade" style={{ gap: 12 }}>
              {porCorp.map(([c, n]) => (
                <div key={c}>
                  <div className="linha entre peq-txt"><b>{c === 'PMMS' ? 'Polícia Militar' : 'Bombeiros Militar'}</b><span>{n}</span></div>
                  <div style={{ background: '#eef2ef', borderRadius: 6, height: 12, marginTop: 6 }}>
                    <div style={{ width: `${(n / max) * 100}%`, background: c === 'PMMS' ? 'var(--verde-escuro)' : 'var(--laranja)', height: 12, borderRadius: 6 }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="muted peq-txt" style={{ marginTop: 14, marginBottom: 0 }}>
              Entradas e saídas financeiras entram aqui na etapa do Financeiro (Econsig, Pix e fechamento do mês).
            </p>
          </div>
          <div className="bloco">
            <div className="bloco-titulo">
              <h2>Notícias recentes</h2>
              <a className="btn link" href={href('/painel/noticias')}><Megaphone size={14} /> Gerar posts</a>
            </div>
            <div className="lista-simples">
              {not.slice(0, 4).map((n) => (
                <div key={n.id}>
                  <span className="tag">{n.categoria}</span>
                  <span style={{ flex: 1 }}>{n.titulo}</span>
                  <span className="data">{fmtDate(n.publicada_em)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="grade" style={{ gap: 18, alignContent: 'start' }}>
          <div className="bloco">
            <div className="bloco-titulo">
              <h2>Agenda de hoje</h2>
              <a className="btn link" href={href('/painel/agenda')}>Abrir agenda</a>
            </div>
            <div className="lista-simples">
              {agendaHoje.map((e) => (
                <div key={e.id}>
                  <span className="hora">{fmtTime(e.inicio)}</span>
                  <span style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: CORES_AGENDA[e.agenda] }} />
                  <span>
                    <b>{e.titulo}</b>
                    <br />
                    <small className="muted">{e.local}{e.descricao ? ' · ' + e.descricao : ''}</small>
                  </span>
                </div>
              ))}
              {!agendaHoje.length && <div className="muted">Nada marcado para hoje.</div>}
            </div>
          </div>
          {niver.length > 0 && (
            <div className="bloco">
              <h2><Cake size={16} style={{ verticalAlign: -2 }} /> Aniversariantes de hoje</h2>
              <div className="lista-simples">
                {niver.map((a) => (
                  <div key={a.id}>
                    <span style={{ flex: 1 }}><b>{a.graduacao} {a.nome_guerra}</b> <small className="muted">{a.nome}</small></span>
                    <a className="btn peq" target="_blank" rel="noreferrer" href={waLink(a.telefone, (modNiver?.texto ?? 'Feliz aniversário, {nome}!').replace('{nome}', a.nome_guerra || a.nome.split(' ')[0]))}>WhatsApp</a>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="bloco">
            <h2>Atenção</h2>
            <div className="lista-simples">
              {vencendo.map((p) => (
                <div key={p.id}>
                  <span className={'tag ' + (em(p.contrato_fim) <= 30 ? 'vermelho' : 'laranja')}>{em(p.contrato_fim) < 0 ? 'vencido' : `vence em ${em(p.contrato_fim)}d`}</span>
                  <span>Contrato {p.nome}</span>
                </div>
              ))}
              {prazos.map((o) => (
                <div key={o.id}>
                  <span className="tag laranja">resposta {fmtDate(o.prazo_resposta)}</span>
                  <span>Ofício {o.numero}/{o.ano} · {o.destinatario}</span>
                </div>
              ))}
              {inad.slice(0, 3).map((a) => (
                <div key={a.id}>
                  <Situacao s={a.situacao} />
                  <span>{a.graduacao} {a.nome}</span>
                </div>
              ))}
              {!vencendo.length && !prazos.length && !inad.length && <div className="muted">Tudo em dia.</div>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
