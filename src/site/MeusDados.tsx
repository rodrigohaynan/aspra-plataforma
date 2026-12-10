import { useEffect,useState } from 'react';
import { Pencil,UserRound } from 'lucide-react';
import { Campo,Modal,flash } from '../components/ui';
import { errMsg,fmtDate,maskCpf,maskPhone,normalizarCelularAssociado,todayIso } from '../lib/format';
import { atualizarMeusDados,CAMPOS_MEUS_DADOS,type MeusDadosPessoais,type CampoMeuDado } from '../lib/store';
import type { Associado } from '../lib/types';
const extrair=(a:Associado):MeusDadosPessoais=>({nome_guerra:a.nome_guerra??null,nascimento:a.nascimento??null,telefone:a.telefone??null,email:a.email??null,cidade:a.cidade??null,endereco:a.endereco??null});
const texto=(v:string|null|undefined)=>v||'Não informado';
export function MeusDados({a,botao=false}:{a:Associado;botao?:boolean}){
 const [dados,setDados]=useState(()=>extrair(a));
 const [form,setForm]=useState<MeusDadosPessoais|null>(null);
 const [orig,setOrig]=useState<MeusDadosPessoais|null>(null);
 const [busy,setBusy]=useState(false);const [erro,setErro]=useState('');
 useEffect(()=>{setDados(extrair(a));},[a.nome_guerra,a.nascimento,a.telefone,a.email,a.cidade,a.endereco]);
 const abrir=()=>{setOrig({...dados});setForm({...dados});setErro('');};
 const fechar=()=>{if(!busy)setForm(null);};
 const up=(k:CampoMeuDado,v:string)=>setForm(f=>f?{...f,[k]:v}:f);
 const salvar=async()=>{
  if(!form||!orig||busy)return;setErro('');
  const patch:Partial<MeusDadosPessoais>={};
  for(const k of CAMPOS_MEUS_DADOS){
   if(form[k]===orig[k])continue;
   let v=form[k]?.trim()||null;
   if(k==='telefone'&&v){v=normalizarCelularAssociado(v);if(!/^[1-9]\d9\d{8}$/.test(v))return setErro('Confira o celular e o DDD.');}
   if(k==='email'&&v&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return setErro('Informe um e-mail válido.');
   if(k==='nascimento'&&v&&(v<'1900-01-01'||v>todayIso()))return setErro('Confira a data de nascimento.');
   patch[k]=v;
  }
  if(!Object.keys(patch).length){setForm(null);return;}
  setBusy(true);
  try{setDados(await atualizarMeusDados(a.id,patch,orig));setForm(null);flash('Seus dados foram atualizados.');}
  catch(e){setErro(errMsg(e));}finally{setBusy(false);}
 };
 const itens=[['Nome completo',a.nome],['CPF',a.cpf?maskCpf(a.cpf):'Não informado'],['Nome de guerra',texto(dados.nome_guerra)],['Nascimento',dados.nascimento?fmtDate(dados.nascimento):'Não informado'],['Celular / WhatsApp',dados.telefone?maskPhone(dados.telefone):'Não informado'],['E-mail',texto(dados.email)],['Cidade',texto(dados.cidade)],['Endereço',texto(dados.endereco)]];
 const janela=form&&<Modal titulo="Editar meus dados" onClose={fechar} base={<><button className="btn" type="button" disabled={busy} onClick={fechar}>Cancelar</button><button className="btn primario" type="button" disabled={busy} onClick={salvar}>{busy?'Salvando…':'Salvar alterações'}</button></>}>
   <p className="muted peq-txt" style={{marginTop:0}}>Mantenha seus contatos atualizados. Nome completo, CPF e dados funcionais são conferidos pela secretaria.</p>
   <fieldset className="grade" disabled={busy} style={{border:0,padding:0,margin:0}}>
    <Campo label="Nome completo"><input readOnly value={a.nome}/></Campo>
    <Campo label="CPF" dica="Alterações de identificação devem ser solicitadas à secretaria."><input readOnly value={maskCpf(a.cpf||'')}/></Campo>
    <Campo label="Nome de guerra"><input maxLength={80} value={form.nome_guerra??''} onChange={e=>up('nome_guerra',e.target.value)}/></Campo>
    <Campo label="Data de nascimento"><input type="date" min="1900-01-01" max={todayIso()} value={form.nascimento??''} onChange={e=>up('nascimento',e.target.value)}/></Campo>
    <Campo label="Celular / WhatsApp" dica="DDD 67 e nono dígito são incluídos quando faltarem."><input type="tel" autoComplete="tel" maxLength={22} value={form.telefone??''} onChange={e=>up('telefone',e.target.value)} onBlur={()=>{if(form.telefone)up('telefone',normalizarCelularAssociado(form.telefone));}}/></Campo>
    <Campo label="E-mail"><input type="email" autoComplete="email" maxLength={254} value={form.email??''} onChange={e=>up('email',e.target.value)}/></Campo>
    <Campo label="Cidade"><input maxLength={120} autoComplete="address-level2" value={form.cidade??''} onChange={e=>up('cidade',e.target.value)}/></Campo>
    <Campo label="Endereço completo"><textarea rows={3} maxLength={500} autoComplete="street-address" value={form.endereco??''} onChange={e=>up('endereco',e.target.value)}/></Campo>
   </fieldset>
   {erro&&<p className="erro" role="alert">{erro}</p>}
  </Modal>;
 if(botao)return <><button className="btn" type="button" onClick={abrir}><Pencil size={16}/> Editar perfil</button>{janela}</>;
 return <section className="bloco meus-dados" aria-labelledby="meus-dados-titulo">
  <div className="meus-dependentes-topo"><h2 id="meus-dados-titulo"><UserRound size={18} aria-hidden="true"/> Meus dados</h2><button className="btn peq primario" type="button" onClick={abrir}><Pencil size={15}/> Editar dados</button></div>
  <dl className="meus-dados-lista">{itens.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  <small className="muted">Mantenha seus contatos atualizados. Nome completo, CPF e dados funcionais são conferidos pela secretaria.</small>
  {janela}
 </section>;
}
