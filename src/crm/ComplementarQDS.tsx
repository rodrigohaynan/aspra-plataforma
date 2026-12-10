import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, CheckCircle2 } from 'lucide-react';
import { Campo,flash } from '../components/ui';
import { DEMO,supabase } from '../lib/store';
import { errMsg,validCpf,onlyDigits,todayIso,normName } from '../lib/format';
import type { Associado, UsuarioEquipe } from '../lib/types';
import { AssociadoForm } from './Associados';
import { NomeConferencia } from './NomeConferencia';

type Linha=Record<string,string|null>;
type Pendencia={nome:string;motivo:string};
type Resumo={linhas:number;seguros:number;cpfs_a_preencher:number;generos_a_preencher:number;atualizados:number;pendencias:Pendencia[];divergencias_genero:Pendencia[]};
const str=(v:unknown)=>String(v??'').trim();
const norm=(v:unknown)=>str(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const data=(v:unknown)=>{
 let iso='';
 if(typeof v==='number'){const d=XLSX.SSF.parse_date_code(v);if(d)iso=[String(d.y).padStart(4,'0'),String(d.m).padStart(2,'0'),String(d.d).padStart(2,'0')].join('-');}
 else {const s=str(v);const m=s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);if(m)iso=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');else if(/^\d{4}-\d{2}-\d{2}/.test(s))iso=s.slice(0,10);}
 if(!iso||iso<'1900-01-01'||iso>todayIso())return null;
 const t=new Date(iso+'T12:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===iso?iso:null;
};
const cpfDe=(v:unknown)=>{let d=onlyDigits(str(v));if((typeof v==='number'||/^\d+$/.test(str(v)))&&d.length<11)d=d.padStart(11,'0');return validCpf(d)?d:null;};
const telefoneDe=(v:unknown)=>{const d=onlyDigits(str(v));return d.length>=8&&d.length<=11?d:d.startsWith('55')&&(d.length===12||d.length===13)?d.slice(2):null;};
export function ComplementarQDS({u,existentes,onUpdated}:{u:UsuarioEquipe;existentes:Associado[];onUpdated:()=>void}){
 const [edit,setEdit]=useState<Associado|null>(null);
 const [dados,setDados]=useState<Linha[]>([]);const [arquivo,setArquivo]=useState('');const [aba,setAba]=useState('');const [res,setRes]=useState<Resumo|null>(null);const [erro,setErro]=useState('');const [busy,setBusy]=useState(false);const [aceite,setAceite]=useState(false);const [feito,setFeito]=useState(false);
 const ler=async(file?:File)=>{if(!file)return;setBusy(true);setErro('');setRes(null);setDados([]);setAceite(false);setFeito(false);try{
  if(file.size>15*1024*1024)throw Error('Limite de 15 MB.');
  const w=XLSX.read(await file.arrayBuffer(),{cellDates:false});const nome=w.SheetNames.find(s=>/QDS.*ATUALIZADO/i.test(s)&&!/DESLIG/i.test(s));if(!nome)throw Error('A aba QDS ATUALIZADO não foi localizada. A aba de desligados não é importada.');
  const ws=w.Sheets[nome];const fim=XLSX.utils.decode_range(ws['!ref']||'A1').e.r+1;if(fim>2001)throw Error('Limite de 2000 registros.');
  const rows=XLSX.utils.sheet_to_json<unknown[]>(ws,{header:1,range:'A1:AB'+fim,defval:'',blankrows:true});
  const h=rows[0]||[];if(norm(h[1])!=='NOME'||!norm(h[4]).includes('MATRIC')||norm(h[9])!=='SEXO'||norm(h[26])!=='CPF')throw Error('Cabeçalhos incompatíveis. Utilize a relação QDS original.');
  const ls=rows.slice(1).filter(r=>str(r[1])&&/^\d+$/.test(str(r[0]))&&Number(r[0])>0).map(r=>{
   const sexo=norm(r[9]), vinc=norm(r[10]);const tel=telefoneDe(r[19]);const email=str(r[20]);const cep=onlyDigits(str(r[18]));const endereco=str(r[13])?[str(r[13]),str(r[16-1]),[str(r[16]),str(r[17])].filter(Boolean).join('/'),cep.length===8?'CEP '+cep:null].filter(Boolean).join(' · '):null;
   return {nome:str(r[1]),matricula:str(r[4])||null,cpf:cpfDe(r[26]),genero:sexo==='F'?'mulher':sexo==='M'?'homem':null,nome_guerra:str(r[7])||null,filiado_em:data(r[8]),nascimento:data(r[11]),telefone:tel,email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null,cidade:str(r[16])||null,endereco,situacao_funcional:['ATIVO','ATIVA','A'].includes(vinc)?'ativa':['RESERVA','RR'].includes(vinc)?'reserva':vinc==='REFORMADO'?'reformado':vinc==='PENSIONISTA'?'pensionista':null};
  });if(!ls.length)throw Error('Não há registros na aba atualizada.');setDados(ls);setArquivo(file.name);setAba(nome);
 }catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 const executar=async(confirmar:boolean)=>{if(busy||!dados.length||confirmar&&(!res||!aceite||feito))return;setBusy(true);setErro('');try{if(DEMO)throw Error('Disponível somente no banco de produção.');const {data,error}=await supabase!.rpc('complementar_qds_aspra',{registros:dados,confirmar});if(error)throw error;setRes(data as Resumo);if(confirmar){setFeito(true);setAceite(false);onUpdated();flash((data as Resumo).atualizados+' cadastros complementados.');}}catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 const pendenciasCpf: Pendencia[]=dados.filter(d=>!d.cpf&&d.nome&&!existentes.some(a=>normName(a.nome)===normName(d.nome!)&&validCpf(onlyDigits(a.cpf)))).map(d=>({nome:d.nome!,motivo:'CPF ausente ou inválido na planilha e não confirmado no cadastro'}));
 const pendencias=[...(res?.pendencias||[]),...(res?.divergencias_genero||[]),...pendenciasCpf];
 return <section className="bloco" style={{marginBottom:18}}><h2>Complementar cadastro com QDS</h2><p className="muted peq-txt">Preenche somente informações faltantes de associados existentes, comparando nome completo, matrícula e CPF. Não cria associados nem reativa desligados. Não altera dados já cadastrados, senhas ou situação de pagamento.</p>
 <Campo label="Planilha original do quadro de sócios"><input type="file" accept=".xlsx,.xls" disabled={busy} onChange={e=>{void ler(e.target.files?.[0]);e.target.value='';}}/></Campo>
 {dados.length>0&&<><p><b>{arquivo}</b><br/><small>{aba} · {dados.length} registros · {dados.filter(d=>!!d.cpf).length} CPFs válidos pelo dígito verificador</small></p><div className="linha"><button className="btn" disabled={busy} onClick={()=>executar(false)}><Upload size={15}/> Conferir correspondências</button></div></>}
 {res&&<div className="grade" style={{marginTop:12}}><div className="grade especial-kpis">{[['Correspondências seguras',res.seguros],['CPFs a preencher',res.cpfs_a_preencher],['Gêneros a preencher',res.generos_a_preencher],['Pendências',new Set(pendencias.map(p=>normName(p.nome))).size]].map(([k,v])=><div className="kpi" key={String(k)}><small>{k}</small><b>{v}</b></div>)}</div>
 {pendencias.length>0&&<details open><summary><b>Conferir registros não vinculados e divergências</b></summary><div className="tabela-wrap" style={{maxHeight:320,overflowY:'auto'}}><table className="tabela"><thead><tr><th>Nome</th><th>Motivo</th></tr></thead><tbody>{pendencias.map((p,i)=><tr key={i}><td><NomeConferencia nome={p.nome} existentes={existentes} pode={!busy&&u.admin} onEdit={setEdit}/></td><td>{p.motivo}</td></tr>)}</tbody></table></div></details>}
 {feito?<p role="status"><b>{res.atualizados} cadastros atualizados.</b> Os demais foram preservados.</p>:<><label className="check"><input type="checkbox" checked={aceite} onChange={e=>setAceite(e.target.checked)}/> Conferi a relação e autorizo preencher somente os campos faltantes dos cadastros correspondentes.</label><button className="btn primario" disabled={busy||!aceite||!res.seguros} onClick={()=>executar(true)}><CheckCircle2 size={16}/> Confirmar complementação</button></>}</div>}
 {erro&&<p className="erro" role="alert">{erro}</p>}<small className="muted">São usados CPF, matrícula, sexo, nome de guerra, nascimento, filiação, telefone, e-mail, cidade, endereço e vínculo funcional reconhecido. Dados bancários, RG e outros campos sem local apropriado no cadastro não são importados.</small>{edit&&<AssociadoForm key={edit.id} a={edit} pode={u.admin} u={u} todos={existentes} conferencia onClose={()=>setEdit(null)} onSaved={()=>{onUpdated();setAceite(false);setFeito(false);void executar(false);}}/>}</section>;
}
