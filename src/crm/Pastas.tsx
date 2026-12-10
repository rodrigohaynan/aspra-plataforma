import { useState } from 'react';
import { ArrowRight, Plus, CalendarDays, ClipboardList, CheckCircle2, Clock, Archive } from 'lucide-react';
import { Campo, flash, Modal } from '../components/ui';
import { errMsg, fmtDate, todayIso } from '../lib/format';
import { href } from '../lib/router';
import { save, useTable } from '../lib/store';
import { SETORES, type SetorId, type UsuarioEquipe } from '../lib/types';
import { podeVer } from '../lib/auth';
import { Barra } from './Layout';
type Status = 'pendente' | 'andamento' | 'concluida' | 'arquivada';
type Demanda = { id: string; setor: SetorId; categoria: string; titulo: string; descricao: string; status: Status; prioridade: 'normal' | 'alta'; prazo?: string | null; criado_em: string };
const STATUS: Record<Status,string> = { pendente:'Pendente', andamento:'Em andamento', concluida:'Concluída', arquivada:'Arquivada' };
const PASTAS: Record<SetorId,{artigo:string;categorias:string[]}> = {
 presidencia:{artigo:'Arts. 35 e 39',categorias:['Deliberações da Diretoria','Assembleias e convocações','Representação institucional','Contratos e convênios','Planejamento anual']},
 vice:{artigo:'Art. 40',categorias:['Acompanhamento de projetos','Apoio à Presidência','Substituição e delegação']},
 secretaria:{artigo:'Apoio administrativo — art. 42',categorias:['Requerimentos','Filiações e desligamentos','Atendimento','Organização documental']},
 financeiro:{artigo:'Arts. 18–23 e 41',categorias:['Econsig e conciliação','Exceções de pagamento','Orçamento','Receitas e despesas','Balancete mensal','Prestação de contas','Repasse ao FASS']},
 administrativo:{artigo:'Art. 42',categorias:['Atas e livros','Patrimônio','Requerimentos','Admissão e desligamento','Assembleias e eleições','Expedientes']},
 juridico:{artigo:'Arts. 44 e 49',categorias:['Organização do atendimento','Relatório mensal','Orientação e palestras','Acompanhamento institucional','Arquivo e transição de gestão']},
 eventos:{artigo:'Art. 45',categorias:['Eventos e inscrições','Esporte e lazer','Campanhas','Projetos sociais','Convênios e propostas','Relatório de atividades']},
 mulheres:{artigo:'Art. 46',categorias:['Ações preventivas','Projetos de igualdade','Palestras e debates','Integração profissional','Participação institucional']},
 comunicacao:{artigo:'Arts. 43 e 50',categorias:['Pauta jornalística','Campanhas e redes sociais','Acervo','Cerimonial','Relações institucionais','Ouvidoria']},
 fass:{artigo:'Arts. 24–26',categorias:['Planejamento de programas','Relatório resumido','Visitas e ações sociais','Prestação de contas do fundo','Apoio à comissão gestora']},
 conselho_fiscal:{artigo:'Art. 33',categorias:['Exame mensal de balancete','Parecer','Solicitação de documentos','Fiscalização patrimonial','Reunião e ata']},
 conselho_consultivo:{artigo:'Art. 47',categorias:['Orientação consultiva','Reuniões','Pauta legislativa','Representação da classe']},
 regionais:{artigo:'Art. 51',categorias:['Demandas regionais','Ações locais','Relatório de atividades','Propostas de orçamento']},
 conselho_recursos:{artigo:'Art. 52',categorias:['Organização de reunião','Controle de prazo','Acompanhamento administrativo']},
};
const LINKS = [{id:'associados',nome:'Associados'},{id:'filiacoes',nome:'Filiações'},{id:'agenda',nome:'Agenda'},{id:'oficios',nome:'Ofícios'},{id:'noticias',nome:'Notícias'},{id:'parceiros',nome:'Parceiros'},{id:'mensagens',nome:'Mensagens'},{id:'contatos',nome:'Contatos'}] as const;
export function Pastas({u}:{u:UsuarioEquipe}){
 const {rows,loading,error}=useTable<Demanda>('demandas_setoriais');
 const [escolha,setEscolha]=useState<SetorId|'todas'>(u.admin?'todas':u.setor);
 const [filtro,setFiltro]=useState<Status|'todas'>('todas');
 const [edit,setEdit]=useState<Partial<Demanda>|null>(null);
 const setor=u.admin?escolha:u.setor;
 const visiveis=rows.filter(d=>setor==='todas'||d.setor===setor);
 const lista=visiveis.filter(d=>filtro==='todas'?d.status!=='arquivada':d.status===filtro);
 const info=setor==='todas'?null:PASTAS[setor];
 const nome=setor==='todas'?'Todas as pastas':SETORES.find(s=>s.id===setor)?.nome;
 const nova=()=>{const s=setor==='todas'?u.setor:setor;setEdit({setor:s,categoria:PASTAS[s].categorias[0],titulo:'',descricao:'',prioridade:'normal',status:'pendente',prazo:null});};
 return <>
 <Barra titulo={nome||'Minha pasta'} sub={info?info.artigo+' · Acompanhamento de atividades estatutárias':'Gestão institucional: acompanhe as demandas de todos os setores.'}><button className="btn primario" onClick={nova}><Plus size={16}/> Nova demanda</button></Barra>
 {u.admin&&<div className="bloco pasta-seletor"><Campo label="Pasta de trabalho"><select value={setor} onChange={e=>{setEscolha(e.target.value as SetorId|'todas');setFiltro('todas');}}><option value="todas">Todas as pastas</option>{SETORES.map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
 {setor==='todas'&&<div className="grade pastas-grade">{SETORES.map(s=><button key={s.id} className="bloco pasta-atalho" onClick={()=>{setEscolha(s.id);setFiltro('todas');}}><b>{s.nome}</b><small className="muted">{PASTAS[s.id].artigo}</small><span>{loading?'—':rows.filter(d=>d.setor===s.id&&['pendente','andamento'].includes(d.status)).length} em aberto <ArrowRight size={14}/></span></button>)}</div>}</div>}
 <div className="linha" style={{marginBottom:16}}><a className="btn primario" href={href('/painel/minha-agenda')}><CalendarDays size={16}/> Minha agenda</a>{(u.admin||['financeiro','presidencia','conselho_fiscal'].includes(u.setor))&&(setor==='financeiro'||setor==='presidencia'||setor==='conselho_fiscal'||setor==='todas')&&<a className="btn" href={href('/painel/financeiro')}>Gestão financeira <ArrowRight size={14}/></a>}{(u.admin||u.setor==='mulheres')&&(setor==='mulheres'||setor==='todas')&&<a className="btn" href={href('/painel/mulheres')}>Rol de mulheres <ArrowRight size={14}/></a>}</div>
 {info&&<div className="bloco pasta-competencias"><h2>Áreas de atuação</h2><div className="linha">{info.categorias.map(c=><span key={c} className="tag verde">{c}</span>)}</div></div>}
 <div className="grade pastas-kpis">{([{id:'pendente',icon:ClipboardList},{id:'andamento',icon:Clock},{id:'concluida',icon:CheckCircle2},{id:'arquivada',icon:Archive}] as const).map(({id,icon:Icon})=><button type="button" key={id} className="kpi pasta-kpi" onClick={()=>setFiltro(filtro===id?'todas':id)}><small><Icon size={16}/> {STATUS[id]}</small><b>{loading?'—':visiveis.filter(d=>d.status===id).length}</b></button>)}</div>
 <div className="bloco"><div className="bloco-titulo pasta-titulo"><h2>Demandas da pasta</h2><select aria-label="Filtrar situação" value={filtro} onChange={e=>setFiltro(e.target.value as Status|'todas')}><option value="todas">Todas (exceto arquivadas)</option>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div>
 {error?<p role="alert" className="erro">Não foi possível carregar as demandas. {error}</p>:loading?<p className="muted">Carregando…</p>:lista.length?<div className="grade">{lista.map(d=><button key={d.id} type="button" className="pasta-demanda" onClick={()=>setEdit(d)}><div className="linha"><span className="tag">{d.categoria}</span>{setor==='todas'&&<small className="muted">{SETORES.find(s=>s.id===d.setor)?.nome}</small>}<span className={'tag '+(d.status==='concluida'?'verde':d.prioridade==='alta'?'laranja':'')}>{STATUS[d.status]}</span></div><b>{d.titulo}</b><div className="linha peq-txt muted">{d.prazo&&<span><CalendarDays size={14}/> {fmtDate(d.prazo)} {d.prazo<todayIso()&&['pendente','andamento'].includes(d.status)?' · Atrasada':''}</span>}{d.prioridade==='alta'&&<span>Prioridade alta</span>}<span>Ver / editar <ArrowRight size={14}/></span></div></button>)}</div>:<p className="muted">Nenhuma demanda neste filtro. Cadastre a primeira atividade da pasta.</p>}</div>
 {LINKS.some(l=>podeVer(u,l.id))&&<div className="bloco"><h2>Módulos disponíveis</h2><div className="linha">{LINKS.filter(l=>podeVer(u,l.id)).map(l=><a key={l.id} className="btn peq" href={href('/painel/'+l.id)}>{l.nome} <ArrowRight size={14}/></a>)}</div></div>}
 <p className="muted peq-txt">Área de planejamento administrativo. Não registre dados pessoais, prontuários, relatos de violência, autos ou informações sigilosas. Demandas não equivalem a deliberações, autorizações de despesa ou decisões estatutárias.</p>
 {edit&&<DemandaForm key={edit.id||'nova'} inicial={edit} u={u} onClose={()=>setEdit(null)}/>}
 </>;
}
function DemandaForm({inicial,u,onClose}:{inicial:Partial<Demanda>;u:UsuarioEquipe;onClose:()=>void}){
 const [f,setF]=useState(inicial);const [busy,setBusy]=useState(false);const [erro,setErro]=useState('');
 const setor=u.admin?(f.setor??u.setor):u.setor;const up=(v:Partial<Demanda>)=>setF(x=>({...x,...v}));
 const salvar=async()=>{if(busy)return;if(!f.titulo?.trim())return setErro('Informe o título da demanda.');setBusy(true);setErro('');try{await save('demandas_setoriais',{id:f.id,setor,categoria:f.categoria||PASTAS[setor].categorias[0],titulo:f.titulo.trim(),descricao:f.descricao||'',status:f.status||'pendente',prioridade:f.prioridade||'normal',prazo:f.prazo||null},u.nome);flash('Demanda salva.');onClose();}catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 return <Modal titulo={f.id?'Editar demanda':'Nova demanda'} onClose={onClose} base={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primario" disabled={busy} onClick={salvar}>{busy?'Salvando…':'Salvar'}</button></>}><div className="grade">
 <Campo label="Pasta"><select value={setor} disabled={!u.admin||!!f.id} onChange={e=>{const s=e.target.value as SetorId;up({setor:s,categoria:PASTAS[s].categorias[0]});}}>{SETORES.filter(s=>u.admin||s.id===u.setor).map(s=><option key={s.id} value={s.id}>{s.nome}</option>)}</select></Campo>
 <Campo label="Categoria"><select value={f.categoria} onChange={e=>up({categoria:e.target.value})}>{PASTAS[setor].categorias.map(c=><option key={c}>{c}</option>)}</select></Campo>
 <Campo label="Título"><input maxLength={180} value={f.titulo||''} onChange={e=>up({titulo:e.target.value})}/></Campo>
 <Campo label="Descrição administrativa" dica="Não inclua dados pessoais ou informações clínicas/processuais."><textarea rows={4} maxLength={3000} value={f.descricao||''} onChange={e=>up({descricao:e.target.value})}/></Campo>
 <div className="grade g2"><Campo label="Prazo"><input type="date" value={f.prazo||''} onChange={e=>up({prazo:e.target.value})}/></Campo><Campo label="Prioridade"><select value={f.prioridade} onChange={e=>up({prioridade:e.target.value as Demanda['prioridade']})}><option value="normal">Normal</option><option value="alta">Alta</option></select></Campo></div>
 <Campo label="Situação"><select value={f.status} onChange={e=>up({status:e.target.value as Status})}>{Object.entries(STATUS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Campo>{erro&&<p className="erro" role="alert">{erro}</p>}</div></Modal>;
}
