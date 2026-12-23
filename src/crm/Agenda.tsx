import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { BotaoAvisar } from '../components/AvisosCelular';
import { Campo, flash, Modal } from '../components/ui';
import { podeEditar } from '../lib/auth';
import { diaLocal, errMsg, fmtDate, fmtTime, todayIso, isoParaCampo, campoParaIso, isoMS } from '../lib/format';
import { remove, save, useTable } from '../lib/store';
import type { Evento, UsuarioEquipe } from '../lib/types';
import { Barra } from './Layout';

export const AGENDAS: Record<Evento['agenda'], { nome: string; cor: string }> = {
  diretoria: { nome: 'Diretoria', cor: '#06401f' },
  secretaria: { nome: 'Secretaria', cor: '#0d7a3c' },
  juridico: { nome: 'Jurídico', cor: '#7a4bd1' },
  eventos: { nome: 'Eventos', cor: '#d9822b' },
};
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const toLocalInput = (iso?: string) => isoParaCampo(iso);

export function Agenda({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Evento>('eventos');
  const [mes, setMes] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [vis, setVis] = useState<Record<string, boolean>>({ diretoria: true, secretaria: true, juridico: true, eventos: true });
  const [edit, setEdit] = useState<Partial<Evento> | null>(null);
  const pode = podeEditar(u, 'agenda');
  const hoje = todayIso();

  const dias = useMemo(() => {
    const ini = new Date(mes);
    ini.setDate(1 - ini.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(ini);
      d.setDate(ini.getDate() + i);
      return d;
    });
  }, [mes]);
  const porDia = useMemo(() => {
    const m = new Map<string, Evento[]>();
    rows.filter((e) => vis[e.agenda]).forEach((e) => {
      const k = diaLocal(e.inicio);
      m.set(k, [...(m.get(k) ?? []), e].sort((a, b) => a.inicio.localeCompare(b.inicio)));
    });
    return m;
  }, [rows, vis]);
  const proximos = rows.filter((e) => vis[e.agenda] && diaLocal(e.inicio) >= hoje).sort((a, b) => a.inicio.localeCompare(b.inicio)).slice(0, 8);
  const novo = (d?: Date) => {
    setEdit({ agenda: 'diretoria', publico: false, inicio: isoMS(d ? d.toLocaleDateString('sv-SE') : todayIso(), 9) });
  };

  return (
    <>
      <Barra titulo="Agendas" sub="Diretoria, secretaria, jurídico e eventos na mesma visão. Marque “aparece no site” para divulgar ao associado.">
        {pode && <button className="btn primario" onClick={() => novo()}><Plus size={16} /> Novo compromisso</button>}
      </Barra>
      <div className="grade agenda-layout">
        <div className="bloco agenda-mes">
          <div className="bloco-titulo">
            <div className="linha" style={{ flexWrap: 'nowrap' }}>
              <button className="icone-btn" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))} aria-label="Mês anterior"><ChevronLeft /></button>
              <h2 style={{ minWidth: 150, textAlign: 'center', whiteSpace: 'nowrap' }}>{MESES[mes.getMonth()]} {mes.getFullYear()}</h2>
              <button className="icone-btn" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} aria-label="Próximo mês"><ChevronRight /></button>
            </div>
            <div className="linha agenda-filtros">
              {Object.entries(AGENDAS).map(([k, a]) => (
                <label key={k} className="check peq-txt" style={{ alignItems: 'center' }}>
                  <input type="checkbox" checked={vis[k]} onChange={(e) => setVis({ ...vis, [k]: e.target.checked })} style={{ accentColor: a.cor, marginTop: 0 }} />
                  {a.nome}
                </label>
              ))}
            </div>
          </div>
          <div className="calendario">
            {SEM.map((s) => <div key={s} className="dia-sem">{s}</div>)}
            {dias.map((d) => {
              const k = d.toLocaleDateString('sv-SE');
              const evs = porDia.get(k) ?? [];
              return (
                <div key={k} className={'dia' + (d.getMonth() !== mes.getMonth() ? ' fora' : '') + (k === hoje ? ' hoje' : '')} onDoubleClick={() => pode && novo(d)}>
                  <span className="n">{d.getDate()}</span>
                  {evs.map((e) => (
                    <div key={e.id} className="ev" style={{ background: AGENDAS[e.agenda].cor }} onClick={() => setEdit(e)} title={e.titulo}>
                      {fmtTime(e.inicio)} {e.titulo}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="muted peq-txt" style={{ margin: '10px 0 0' }}><span className="so-desk">Dica: clique duas vezes em um dia para marcar um compromisso.</span><span className="so-mob">Toque em um compromisso colorido para ver ou editar.</span></p>
        </div>
        <div className="bloco agenda-proximos" style={{ alignSelf: 'start' }}>
          <h2>Próximos compromissos</h2>
          <div className="lista-simples">
            {proximos.map((e) => (
              <div key={e.id} style={{ cursor: 'pointer' }} onClick={() => setEdit(e)}>
                <span style={{ width: 4, alignSelf: 'stretch', borderRadius: 4, background: AGENDAS[e.agenda].cor }} />
                <span style={{ flex: 1 }}>
                  <b>{e.titulo}</b>
                  <br />
                  <small className="muted">{fmtDate(e.inicio)} · {fmtTime(e.inicio)} {e.local && '· ' + e.local}</small>
                </span>
                {e.publico && <span className="tag verde">site</span>}
              </div>
            ))}
            {!proximos.length && <div className="muted">Nada agendado.</div>}
          </div>
        </div>
      </div>
      {edit && <EventoForm e={edit} pode={pode} u={u} onClose={() => setEdit(null)} />}
    </>
  );
}

function EventoForm({ e, pode, u, onClose }: { e: Partial<Evento>; pode: boolean; u: UsuarioEquipe; onClose: () => void }) {
  const [f, setF] = useState(e);
  const [erro, setErro] = useState('');
  const up = (p: Partial<Evento>) => setF((x) => ({ ...x, ...p }));
  const salvar = async () => {
    if (!f.titulo?.trim() || !f.inicio) return setErro('Informe título e data.');
    try {
      await save('eventos', f, u.nome);
      flash('Compromisso salvo.');
      onClose();
    } catch (err) {
      setErro(errMsg(err));
    }
  };
  return (
    <Modal
      titulo={f.id ? 'Compromisso' : 'Novo compromisso'}
      onClose={onClose}
      base={
        pode && (
          <>
            {f.id && <button className="btn perigo" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm('Excluir compromisso?')) { await remove('eventos', f.id!, u.nome); onClose(); } }}><Trash2 size={15} /> Excluir</button>}
            {e.id && e.publico && <BotaoAvisar tipo="evento" id={e.id} nome={e.titulo ?? ''} />}
            <button className="btn" onClick={onClose}>Cancelar</button>
            <button className="btn primario" onClick={salvar}>Salvar</button>
          </>
        )
      }
    >
      <fieldset disabled={!pode} style={{ border: 0, padding: 0, margin: 0 }} className="grade">
        <Campo label="Título"><input value={f.titulo ?? ''} onChange={(ev) => up({ titulo: ev.target.value })} /></Campo>
        <div className="grade g2">
          <Campo label="Início"><input type="datetime-local" value={toLocalInput(f.inicio)} onChange={(ev) => { const v = campoParaIso(ev.target.value); if (v) up({ inicio: v }); }} /></Campo>
          <Campo label="Fim (opcional)"><input type="datetime-local" value={toLocalInput(f.fim)} onChange={(ev) => up({ fim: ev.target.value ? campoParaIso(ev.target.value) ?? undefined : undefined })} /></Campo>
          <Campo label="Agenda">
            <select value={f.agenda} onChange={(ev) => up({ agenda: ev.target.value as Evento['agenda'] })}>
              {Object.entries(AGENDAS).map(([k, a]) => <option key={k} value={k}>{a.nome}</option>)}
            </select>
          </Campo>
          <Campo label="Local"><input value={f.local ?? ''} onChange={(ev) => up({ local: ev.target.value })} /></Campo>
        </div>
        <Campo label="Descrição"><textarea style={{ minHeight: 70 }} value={f.descricao ?? ''} onChange={(ev) => up({ descricao: ev.target.value })} /></Campo>
        <label className="check"><input type="checkbox" checked={!!f.publico} onChange={(ev) => up({ publico: ev.target.checked })} /> Aparece na agenda do site (para associados)</label>
        {f.agenda === 'diretoria' && (
          <>
            <Campo label="Pauta da reunião"><textarea style={{ minHeight: 70 }} value={f.pauta ?? ''} onChange={(ev) => up({ pauta: ev.target.value })} placeholder="1. …&#10;2. …" /></Campo>
            <Campo label="Ata / encaminhamentos" dica="Registre presentes, decisões e quem ficou responsável por cada tarefa"><textarea value={f.ata ?? ''} onChange={(ev) => up({ ata: ev.target.value })} /></Campo>
          </>
        )}
      </fieldset>
      {erro && <div className="erro" style={{ marginTop: 10 }}>{erro}</div>}
    </Modal>
  );
}
