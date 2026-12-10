import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Users } from 'lucide-react';
import { Campo, Modal, flash } from '../components/ui';
import { errMsg, fmtDate, todayIso } from '../lib/format';
import { gerenciarMeusDependentes } from '../lib/store';
import type { Associado, Dependente } from '../lib/types';

type Acao = { tipo: 'inserir'|'editar'|'excluir'; indice: number|null; dados: Dependente; anteriores: Dependente[] };
const PARENTESCOS = ['Cônjuge','Companheiro(a)','Filho(a)','Enteado(a)','Pai/Mãe','Outro'];
export function MeusDependentes({a,botao=false}:{a:Associado;botao?:boolean}) {
 const [deps,setDeps]=useState<Dependente[]>(a.dependentes??[]);
 const [acao,setAcao]=useState<Acao|null>(null);
 const [busy,setBusy]=useState(false);
 const [erro,setErro]=useState('');
 const [lista,setLista]=useState(false);
 useEffect(()=>{setDeps(a.dependentes??[]);},[a.dependentes]);
 const abrir=(tipo:Acao['tipo'],indice:number|null=null)=>{setErro('');setAcao({tipo,indice,dados:indice===null?{nome:'',parentesco:'Filho(a)'}:{...deps[indice]},anteriores:deps});};
 const fechar=()=>{if(!busy)setAcao(null);};
 const up=(p:Partial<Dependente>)=>setAcao(v=>v?{...v,dados:{...v.dados,...p}}:null);
 const gravar=async()=>{
  if(!acao||busy)return;
  const d=acao.dados;setErro('');
  if(acao.tipo!=='excluir'&&(d.nome.trim().length<2||!d.parentesco.trim()))return setErro('Informe o nome completo e o parentesco.');
  if(acao.tipo!=='excluir'&&d.nascimento&&(d.nascimento>todayIso()||d.nascimento<'1900-01-01'))return setErro('Confira a data de nascimento.');
  setBusy(true);
  try{
   const dados=acao.tipo==='excluir'?null:{nome:d.nome.trim(),parentesco:d.parentesco.trim(),...(d.nascimento?{nascimento:d.nascimento}:{})};
   const lista=await gerenciarMeusDependentes(a.id,acao.anteriores,acao.tipo,acao.indice,dados);
   setDeps(lista);setAcao(null);flash(acao.tipo==='excluir'?'Dependente excluído.':'Dependente salvo.');
  }catch(e){setErro(errMsg(e));}finally{setBusy(false);}
 };
 const janela=acao&&<Modal titulo={acao.tipo==='excluir'?'Excluir dependente':acao.tipo==='editar'?'Editar dependente':'Adicionar dependente'} onClose={fechar} base={<><button type="button" className="btn" disabled={busy} onClick={fechar}>Cancelar</button><button type="button" className={'btn '+(acao.tipo==='excluir'?'perigo':'primario')} disabled={busy} onClick={gravar}>{busy?'Salvando…':acao.tipo==='excluir'?'Confirmar exclusão':'Salvar'}</button></>}>
   {acao.tipo==='excluir'?<p>Deseja excluir <b>{acao.dados.nome}</b> da sua relação de dependentes?</p>:<fieldset className="grade" disabled={busy} style={{border:0,padding:0,margin:0}}>
    <Campo label="Nome completo *"><input maxLength={180} autoComplete="off" value={acao.dados.nome} onChange={e=>up({nome:e.target.value})}/></Campo>
    <Campo label="Parentesco *"><select value={acao.dados.parentesco} onChange={e=>up({parentesco:e.target.value})}>{!PARENTESCOS.includes(acao.dados.parentesco)&&<option value={acao.dados.parentesco}>{acao.dados.parentesco||'Selecione'}</option>}{PARENTESCOS.map(p=><option key={p}>{p}</option>)}</select></Campo>
    <Campo label="Data de nascimento (opcional)"><input type="date" min="1900-01-01" max={todayIso()} value={acao.dados.nascimento||''} onChange={e=>up({nascimento:e.target.value||undefined})}/></Campo>
   </fieldset>}
   {erro&&<p className="erro" role="alert">{erro}</p>}
  </Modal>;
 if(botao)return <><button type="button" className="btn" onClick={()=>deps.length?setLista(true):abrir('inserir')}><Users size={16}/> Dependentes{deps.length?<b className="btn-contador">{deps.length}</b>:null}</button>
  {lista&&!acao&&<Modal titulo="Meus dependentes" onClose={()=>setLista(false)} base={<><button type="button" className="btn" onClick={()=>setLista(false)}>Fechar</button><button type="button" className="btn primario" onClick={()=>abrir('inserir')}><Plus size={15}/> Adicionar dependente</button></>}>{deps.length?<div className="meus-dependentes-lista">{deps.map((d,i)=><article key={i} className="meus-dependentes-item"><div><b>{d.nome}</b><small>{d.parentesco}{d.nascimento?' · '+fmtDate(d.nascimento):''}</small></div><div className="linha"><button type="button" className="btn peq" aria-label={'Editar '+d.nome} onClick={()=>abrir('editar',i)}><Pencil size={14}/> Editar</button><button type="button" className="btn peq perigo" aria-label={'Excluir '+d.nome} onClick={()=>abrir('excluir',i)}><Trash2 size={14}/> Excluir</button></div></article>)}</div>:<p className="muted peq-txt">Nenhum dependente cadastrado.</p>}<p className="muted peq-txt">Os benefícios seguem as regras da ASPRA-MS.</p></Modal>}
  {janela}</>;
 return <section className="bloco meus-dependentes" aria-labelledby="meus-dependentes-titulo">
  <div className="meus-dependentes-topo"><h2 id="meus-dependentes-titulo"><Users size={18} aria-hidden="true"/> Meus dependentes <small>({deps.length})</small></h2><button type="button" className="btn peq primario" onClick={()=>abrir('inserir')}><Plus size={15}/> Adicionar</button></div>
  {deps.length?<div className="meus-dependentes-lista">{deps.map((d,i)=><article key={i} className="meus-dependentes-item"><div><b>{d.nome}</b><small>{d.parentesco}{d.nascimento?' · '+fmtDate(d.nascimento):''}</small></div><div className="linha"><button type="button" className="btn peq" aria-label={'Editar '+d.nome} onClick={()=>abrir('editar',i)}><Pencil size={14}/> Editar</button><button type="button" className="btn peq perigo" aria-label={'Excluir '+d.nome} onClick={()=>abrir('excluir',i)}><Trash2 size={14}/> Excluir</button></div></article>)}</div>:<p className="muted peq-txt">Nenhum dependente cadastrado.</p>}
  <small className="muted">Mantenha seus dados atualizados. Os benefícios seguem as regras da ASPRA-MS.</small>
  {janela}
 </section>;
}
