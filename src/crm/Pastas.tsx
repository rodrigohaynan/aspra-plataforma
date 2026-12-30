import { useState } from 'react';
import { ArrowRight, Plus, CalendarDays, ClipboardList, CheckCircle2, Clock, Archive, Download, AlertCircle, FileText } from 'lucide-react';
import { Campo, flash, Modal } from '../components/ui';
import { errMsg, fmtDate, todayIso } from '../lib/format';
import { irAoTopo } from '../lib/router';
import { save, useTable } from '../lib/store';
import { SETORES, type SetorId, type UsuarioEquipe } from '../lib/types';
import { PASTAS, type Atividade } from './competencias';
import { Barra } from './Layout';
import { FerramentasPasta } from './FerramentasPasta';
import { Hoje } from './Hoje';
import { Obrigacoes } from './Obrigacoes';
import { AgendaSetorial, Financeiro } from './Especializados';
import { veFinancas } from '../lib/financas';
type Status = 'pendente' | 'andamento' | 'concluida' | 'arquivada';
type Demanda = { id: string; setor: SetorId; categoria: string; titulo: string; descricao: string; status: Status; prioridade: 'normal' | 'alta'; prazo?: string | null; competencia?: string|null; referencia_documental?: string; resultado?: string; criado_em: string };
const STATUS: Record<Status,string> = { pendente:'Pendente', andamento:'Em andamento', concluida:'Concluída', arquivada:'Arquivada' };
const aberta=(d:Demanda)=>d.status==='pendente'||d.status==='andamento';
const atrasada=(d:Demanda)=>aberta(d)&&!!d.prazo&&d.prazo<todayIso();
const nomeSetor=(s:SetorId)=>SETORES.find(x=>x.id===s)?.nome||s;
const prazo15=(mes:string)=>{if(!/^\d{4}-\d{2}$/.test(mes))return null;const [a,m]=mes.split('-').map(Number);const d=new Date(a,m,15,12);return String(d.getFullYear())+'-'+String(d.getMonth()+1).padStart(2,'0')+'-15';};
const csvCell=(v:unknown)=>{let x=String(v??'');if(/^[\s]*[=+\-@\t\r]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"';};
function exportar(lista:Demanda[],setor:SetorId|'todas'){
 const linhas=[['Pasta','Competência','Atividade','Base estatutária','Título','Situação','Prioridade','Prazo','Descrição administrativa','Referência documental','Resultado'],...lista.map(d=>[nomeSetor(d.setor),d.competencia?.slice(0,7)||'',d.categoria,PASTAS[d.setor].atividades.find(a=>a.nome===d.categoria)?.ref||PASTAS[d.setor].artigo,d.titulo,STATUS[d.status],d.prioridade,d.prazo||'',d.descricao,d.referencia_documental||'',d.resultado||''])];
 const blob=new Blob(['\uFEFF'+linhas.map(l=>l.map(csvCell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='aspra-relatorio-'+setor+'-'+todayIso()+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function Pastas({u}:{u:UsuarioEquipe}){
 const {rows,loading,error}=useTable<Demanda>('demandas_setoriais');
 const [escolha,setEscolha]=useState<SetorId|'todas'>(u.admin?'todas':u.setor);
 const [filtro,setFiltro]=useState<Status|'todas'|'atrasadas'>('todas');
 const [categoria,setCategoria]=useState('');const [mes,setMes]=useState('');const [busca,setBusca]=useState('');const [edit,setEdit]=useState<Partial<Demanda>|null>(null);
 const setoresPermitidos=u.admin?SETORES:SETORES.filter(s=>s.id===u.setor||u.setores_adicionais?.includes(s.id));
 const setor=u.admin?escolha:escolha!=='todas'&&setoresPermitidos.some(s=>s.id===escolha)?escolha:u.setor;
 const info=setor==='todas'?null:PASTAS[setor];
 const visiveis=rows.filter(d=>(setor==='todas'||d.setor===setor)&&(!mes||d.competencia?.startsWith(mes)));
 const categorias=info?[...new Set([...info.atividades.map(a=>a.nome),...visiveis.map(d=>d.categoria)])]:[...new Set(visiveis.map(d=>d.categoria))].sort();
 const lista=visiveis.filter(d=>(filtro==='todas'?d.status!=='arquivada':filtro==='atrasadas'?atrasada(d):d.status===filtro)&&(!categoria||d.categoria===categoria)&&[d.titulo,d.descricao,d.referencia_documental,d.resultado].join(' ').toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))).sort((a,b)=>Number(atrasada(b))-Number(atrasada(a))||(a.prazo||'9999').localeCompare(b.prazo||'9999')||b.criado_em.localeCompare(a.criado_em));
 const nome=setor==='todas'?'Todas as pastas':nomeSetor(setor);
 const [pedido,setPedido]=useState<{id:string}|null>(null);
 const trocar=(s:SetorId|'todas')=>{setEscolha(s);setPedido(null);setFiltro('todas');setCategoria('');setBusca('');irAoTopo();};
 const nova=(a?:Atividade)=>{const s=setor==='todas'?u.setor:setor;const t=a||PASTAS[s].atividades[0];const periodo=mes||todayIso().slice(0,7);setEdit({setor:s,categoria:t.nome,titulo:'',descricao:'',prioridade:'normal',status:'pendente',competencia:periodo+'-01',prazo:t.prazo==='dia15'?prazo15(periodo):null,referencia_documental:'',resultado:''});};
 return <>
 <Barra titulo={nome} sub={info?info.missao:'Pendências e demandas de todos os setores.'}></Barra>
 <Hoje u={u}/>
 {setor==='financeiro'&&veFinancas(u)&&<section className="pasta-financeiro" aria-label="Gestão financeira"><Financeiro u={u} embutido/></section>}
 {(u.admin||setoresPermitidos.length>1)&&<div className="bloco pasta-seletor"><Campo label="Pasta de trabalho"><select value={setor} onChange={e=>trocar(e.target.value as SetorId|'todas')}>{u.admin&&<option value="todas">Todas as pastas</option>}{setoresPermitidos.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
 {setor==='todas'&&<div className="grade pastas-grade">{SETORES.map(s=><button key={s.id} className="bloco pasta-atalho" onClick={()=>trocar(s.id)}><b>{s.nome}</b><small className="muted">{PASTAS[s.id].artigo}</small><span>{loading?'—':rows.filter(d=>d.setor===s.id&&aberta(d)).length} em aberto <ArrowRight size={14}/></span></button>)}</div>}</div>}
 {setor!=='todas'&&<FerramentasPasta key={'ferramentas-'+setor} setor={setor} u={u} pedido={pedido}/>}
 {setor!=='todas'&&<Obrigacoes key={'obrigacoes-'+setor} setor={setor} u={u} rows={rows} loading={loading} abrirFerramenta={id=>setPedido({id})}/>}
 <section className="bloco pasta-agenda-card" aria-label="Minha agenda"><AgendaSetorial key={u.id} u={u} compacto/></section>
 <details key={'demandas-'+setor} className="bloco pasta-recolhivel"><summary><b>Demandas e relatórios administrativos</b><small>{rows.filter(d=>(setor==='todas'||d.setor===setor)&&aberta(d)).length} em aberto</small></summary>
 <div className="linha" style={{margin:'12px 0'}}><button className="btn primario" onClick={()=>nova()}><Plus size={16}/> Nova demanda</button></div>
 <div className="bloco pasta-filtro-periodo"><Campo label="Competência do relatório (opcional)"><input type="month" value={mes} onChange={e=>setMes(e.target.value)}/></Campo>{mes&&<button className="btn peq" onClick={()=>setMes('')}>Todas as competências</button>}<button className="btn" disabled={loading||!!error} onClick={()=>exportar(lista,setor)}><Download size={15}/> Exportar lista filtrada (CSV)</button></div>
 <div className="grade pastas-kpis estatuto-kpis">{([{id:'pendente',icon:ClipboardList},{id:'andamento',icon:Clock},{id:'atrasadas',icon:AlertCircle},{id:'concluida',icon:CheckCircle2},{id:'arquivada',icon:Archive}] as const).map(({id,icon:Icon})=><button type="button" key={id} aria-pressed={filtro===id} className="kpi pasta-kpi" onClick={()=>setFiltro(filtro===id?'todas':id)}><small><Icon size={16}/> {id==='atrasadas'?'Atrasadas':STATUS[id]}</small><b>{loading?'—':visiveis.filter(d=>id==='atrasadas'?atrasada(d):d.status===id).length}</b></button>)}</div>
 <div className="bloco" id="demandas-estatuto"><div className="bloco-titulo pasta-titulo"><h2>Demandas da pasta</h2><small>{lista.length} registro(s)</small></div>
 <div className="estatuto-filtros"><input aria-label="Buscar demandas" placeholder="Buscar demanda ou documento" value={busca} onChange={e=>setBusca(e.target.value)}/><select aria-label="Filtrar atividade" value={categoria} onChange={e=>setCategoria(e.target.value)}><option value="">Todas as atribuições</option>{categorias.map(c=><option key={c}>{c}</option>)}</select><select aria-label="Filtrar situação" value={filtro} onChange={e=>setFiltro(e.target.value as typeof filtro)}><option value="todas">Todas (exceto arquivadas)</option><option value="atrasadas">Atrasadas</option>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 {error?<p role="alert" className="erro">Não foi possível carregar as demandas. {error}</p>:loading?<p className="muted">Carregando…</p>:lista.length?<div className="grade">{lista.map(d=><button key={d.id} type="button" className="pasta-demanda" onClick={()=>setEdit(d)}><div className="linha"><span className="tag">{d.categoria}</span>{setor==='todas'&&<small className="muted">{nomeSetor(d.setor)}</small>}<span className={'tag '+(d.status==='concluida'?'verde':d.prioridade==='alta'?'laranja':'')}>{STATUS[d.status]}</span></div><b>{d.titulo}</b><div className="linha peq-txt muted">{d.competencia&&<span>Competência {d.competencia.slice(0,7)}</span>}{d.prazo&&<span><CalendarDays size={14}/> {fmtDate(d.prazo)} {atrasada(d)?' · Atrasada':''}</span>}{d.referencia_documental&&<span><FileText size={14}/> Documento referenciado</span>}{d.prioridade==='alta'&&<span>Prioridade alta</span>}<span>Ver / editar <ArrowRight size={14}/></span></div></button>)}</div>:<p className="muted">Nenhuma demanda neste filtro. Cadastre uma atividade da pasta.</p>}</div>
 <p className="muted peq-txt">Não registre dados pessoais nem informações sigilosas.</p>
 </details>
 {info&&<details key={'atribuicoes-'+setor} className="bloco pasta-recolhivel"><summary><b>Ajuda: atribuições da pasta</b><small>Estatuto, {info.artigo}</small></summary><div className="estatuto-texto"><p>{info.missao}</p>{info.atividades.map(a=><p key={a.nome}><b>{a.ref} — {a.nome}.</b> {a.orientacao}</p>)}</div></details>}
 {edit&&<DemandaForm key={edit.id||'nova'} inicial={edit} u={u} onClose={()=>setEdit(null)}/>}
 </>;
}
function DemandaForm({inicial,u,onClose}:{inicial:Partial<Demanda>;u:UsuarioEquipe;onClose:()=>void}){
 const [f,setF]=useState(inicial);const [busy,setBusy]=useState(false);const [erro,setErro]=useState('');
 const permitidos=SETORES.filter(s=>u.admin||s.id===u.setor||u.setores_adicionais?.includes(s.id));const setor=f.setor&&permitidos.some(s=>s.id===f.setor)?f.setor:u.setor;const info=PASTAS[setor];const atividade=info.atividades.find(a=>a.nome===f.categoria);const up=(v:Partial<Demanda>)=>setF(x=>({...x,...v}));
 const competencia=f.competencia?.slice(0,7)||'';const prazoSugerido=atividade?.prazo==='dia15'?prazo15(competencia):null;
 const salvar=async()=>{if(busy)return;if(!f.titulo?.trim())return setErro('Informe o título da demanda.');if(atividade?.prazo==='dia15'&&!competencia)return setErro('Informe a competência do balancete.');setBusy(true);setErro('');try{await save('demandas_setoriais',{id:f.id,setor,categoria:f.categoria||info.atividades[0].nome,titulo:f.titulo.trim(),descricao:f.descricao||'',status:f.status||'pendente',prioridade:f.prioridade||'normal',prazo:f.prazo||null,competencia:f.competencia||null,referencia_documental:f.referencia_documental||'',resultado:f.resultado||''},u.nome);flash('Demanda salva.');onClose();}catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 return <Modal titulo={f.id?'Editar demanda':'Registrar atividade estatutária'} onClose={onClose} base={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy?'Salvando…':'Salvar'}</button></>}><div className="grade">
 <Campo label="Pasta"><select value={setor} disabled={permitidos.length<2||!!f.id} onChange={e=>{const s=e.target.value as SetorId;const a=PASTAS[s].atividades[0];up({setor:s,categoria:a.nome,prazo:a.prazo==='dia15'?prazo15(competencia):null});}}>{permitidos.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
 <Campo label="Competência estatutária"><select value={f.categoria} onChange={e=>{const a=info.atividades.find(a=>a.nome===e.target.value);up({categoria:e.target.value,...(a?.prazo==='dia15'?{prazo:prazo15(competencia)}:{})});}}>{f.categoria&&!atividade&&<option>{f.categoria}</option>}{info.atividades.map(a=><option key={a.nome}>{a.nome}</option>)}</select></Campo>
 {atividade&&<div className="estatuto-orientacao"><b>{atividade.ref}</b><p>{atividade.orientacao}</p></div>}
 <Campo label="Título"><input maxLength={180} value={f.titulo||''} onChange={e=>up({titulo:e.target.value})}/></Campo>
 <Campo label="Descrição administrativa" dica="Não inclua dados pessoais ou informações clínicas/processuais."><textarea rows={4} maxLength={3000} value={f.descricao||''} onChange={e=>up({descricao:e.target.value})}/></Campo>
 <div className="grade g2"><Campo label="Competência (mês de referência)"><input type="month" value={competencia} onChange={e=>up({competencia:e.target.value?e.target.value+'-01':null,...(atividade?.prazo==='dia15'?{prazo:prazo15(e.target.value)}:{})})}/></Campo><Campo label="Prazo"><input type="date" value={f.prazo||''} onChange={e=>up({prazo:e.target.value})}/></Campo></div>
 {prazoSugerido&&<small className="muted">Prazo estatutário do balancete: {fmtDate(prazoSugerido)}. A alteração do prazo de acompanhamento não modifica a obrigação estatutária.</small>}
 <Campo label="Referência documental" dica="Número de ata, ofício, protocolo ou relatório, sem conteúdo sigiloso."><input maxLength={300} value={f.referencia_documental||''} onChange={e=>up({referencia_documental:e.target.value})}/></Campo>
 <Campo label="Resultado / encaminhamento"><textarea maxLength={3000} rows={3} value={f.resultado||''} onChange={e=>up({resultado:e.target.value})}/></Campo>
 <div className="grade g2"><Campo label="Prioridade"><select value={f.prioridade} onChange={e=>up({prioridade:e.target.value as Demanda['prioridade']})}><option value="normal">Normal</option><option value="alta">Alta</option></select></Campo><Campo label="Situação"><select value={f.status} onChange={e=>up({status:e.target.value as Status})}>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Campo></div>{erro&&<p className="erro" role="alert">{erro}</p>}</div></Modal>;
}
