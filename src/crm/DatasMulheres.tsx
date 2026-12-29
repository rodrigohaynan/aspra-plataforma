import { useState } from 'react';
import { CalendarHeart, ChevronRight, ExternalLink, Plus } from 'lucide-react';
import { proximasDatas, faltaTexto, quandoData, type Ocorrencia } from '../lib/datasMulheres';
import { fmtDate, todayIso } from '../lib/format';
import { href } from '../lib/router';
import { useTable } from '../lib/store';
import type { UsuarioEquipe } from '../lib/types';
import { OperacaoForm, type Operacao } from './FerramentasPasta';
import { Barra } from './Layout';

/** Troca entre o rol e as datas, igual nas duas telas. */
export function AbasMulheres({ atual }: { atual: 'rol' | 'datas' }) {
  return (
    <nav className="seg mulheres-abas" aria-label="Diretoria de Mulheres">
      <a href={href('/painel/mulheres')} className={atual === 'rol' ? 'ativo' : ''} aria-current={atual === 'rol' ? 'page' : undefined}>Rol de mulheres</a>
      <a href={href('/painel/mulheres-datas')} className={atual === 'datas' ? 'ativo' : ''} aria-current={atual === 'datas' ? 'page' : undefined}>Datas comemorativas</a>
    </nav>
  );
}

/** Cartão da pasta: as três datas mais próximas. */
export function ProximasDatasMulheres() {
  const prox = proximasDatas(todayIso()).slice(0, 3);
  return (
    <section className="bloco datas-prox" aria-label="Próximas datas das mulheres">
      <div className="bloco-titulo"><h2><CalendarHeart size={18} /> Próximas datas</h2><a className="btn peq" href={href('/painel/mulheres-datas')}>Ver todas <ChevronRight size={14} /></a></div>
      <div className="lista-simples">{prox.map((o) => <div key={o.id}><span><b>{o.nome}</b><br /><small className="muted">{quandoData(o)}</small></span><span className={'tag' + (o.faltam <= 30 ? ' ouro' : '')}>{faltaTexto(o)}</span></div>)}</div>
    </section>
  );
}

export function DatasMulheres({ u }: { u: UsuarioEquipe }) {
  const { rows } = useTable<Operacao>('crm_operacoes');
  const [soMilitar, setSoMilitar] = useState(false);
  const [edit, setEdit] = useState<Partial<Operacao> | null>(null);
  const acoes = rows.filter((r) => r.ferramenta === 'acoes_mulheres');
  const lista = proximasDatas(todayIso()).filter((d) => !soMilitar || d.militar);
  const daData = (o: Ocorrencia) => acoes.filter((r) => r.dados.data_id === o.id && String(r.dados.data_ano) === o.de.slice(0, 4) && r.dados.status !== 'Cancelada');
  const planejar = (o: Ocorrencia) => setEdit({ ferramenta: 'acoes_mulheres', dados: { titulo: o.nome, tipo: o.militar ? 'Protagonismo' : 'Conscientização', data: o.emCurso ? todayIso() : o.de, status: 'Planejada', data_id: o.id, data_ano: o.de.slice(0, 4) } });
  return (
    <>
      <Barra titulo="Datas comemorativas" sub="Diretoria de Mulheres · datas das mulheres, das policiais e das bombeiras militares" />
      <AbasMulheres atual="datas" />
      <label className="check datas-filtro"><input type="checkbox" checked={soMilitar} onChange={(e) => setSoMilitar(e.target.checked)} /> Mostrar só as datas das policiais e bombeiras militares</label>
      <div className="grade datas-lista">
        {lista.map((o) => (
          <article className="bloco data-mulher" key={o.id}>
            <div className="linha data-topo"><b className="data-quando">{quandoData(o)}</b><span className={'tag' + (o.faltam <= 30 ? ' ouro' : '')}>{faltaTexto(o)}</span>{o.militar && <span className="tag verde">PM e BM</span>}</div>
            <h2>{o.nome}</h2>
            <p className="muted">{o.sobre}</p>
            <a className="data-fonte" href={o.url} target="_blank" rel="noreferrer">Fonte: {o.fonte} <ExternalLink size={12} /></a>
            {daData(o).map((r) => <button key={r.id} className="btn peq" onClick={() => setEdit(r)}>{r.dados.status}: {r.dados.titulo}{r.dados.data ? ' · ' + fmtDate(String(r.dados.data)) : ''}</button>)}
            <button className="btn primario peq" onClick={() => planejar(o)}><Plus size={14} /> Planejar ação</button>
          </article>
        ))}
      </div>
      <p className="muted peq-txt">As ações planejadas aqui ficam em “Projetos e campanhas”, na sua pasta.</p>
      {edit && <OperacaoForm key={edit.id || 'nova'} id="acoes_mulheres" inicial={edit} todos={acoes} u={u} somenteLeitura={false} onClose={() => setEdit(null)} />}
    </>
  );
}
