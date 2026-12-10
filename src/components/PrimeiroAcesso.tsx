import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Campo } from './ui';
import { errMsg,maskCpf,onlyDigits,validCpf } from '../lib/format';
import { entrar } from '../lib/auth';
import { supabase } from '../lib/store';
import { go } from '../lib/router';
const INICIAL='asprams123';
async function chamar(body:Record<string,string>){
 const {data,error}=await supabase!.functions.invoke('ativar-associado',{body});
 if(error){let msg='Não foi possível concluir. Confira os dados ou fale com a secretaria.';try{const r=(error as {context?:Response}).context;if(r){const j=await r.json();if(typeof j.error==='string')msg=j.error;}}catch{}throw new Error(msg);}
 if(data?.error)throw new Error(data.error);return data;
}
export function PrimeiroAcesso({cpfInicial='',senhaInicial='',onVoltar}:{cpfInicial?:string;senhaInicial?:string;onVoltar:()=>void}){
 const [cpf,setCpf]=useState(cpfInicial);const [senha,setSenha]=useState(senhaInicial);
 const [id,setId]=useState('');const [codigo,setCodigo]=useState('');const [nova,setNova]=useState('');const [confirmacao,setConfirmacao]=useState('');
 const [busy,setBusy]=useState(false);const [erro,setErro]=useState('');const [mensagem,setMensagem]=useState('');const [concluido,setConcluido]=useState(false);
 const solicitar=async()=>{if(busy)return;setErro('');if(!validCpf(onlyDigits(cpf)))return setErro('Informe um CPF válido.');if(senha!==INICIAL)return setErro('Confira a senha inicial informada pela ASPRA-MS.');setBusy(true);try{const r=await chamar({acao:'solicitar',cpf:onlyDigits(cpf),senhaInicial:senha});setId(r.id);setMensagem(r.mensagem);setCodigo('');}catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 const ativar=async()=>{if(busy)return;setErro('');if(!/^\d{6}$/.test(codigo))return setErro('Informe o código de seis dígitos.');if(nova.length<8||nova.length>72||new TextEncoder().encode(nova).length>72||nova.toLowerCase()===INICIAL)return setErro('Escolha uma senha pessoal de pelo menos oito caracteres, diferente da inicial.');if(nova!==confirmacao)return setErro('As senhas não coincidem.');setBusy(true);try{await chamar({acao:'ativar',cpf:onlyDigits(cpf),id,codigo,novaSenha:nova});setConcluido(true);setSenha('');setCodigo('');setNova('');setConfirmacao('');try{await entrar(cpf,nova);go('/associado');}catch{setMensagem('Acesso ativado. Volte ao login e entre com sua nova senha.');}}catch(e){setErro(errMsg(e));}finally{setBusy(false);}};
 return <form onSubmit={e=>{e.preventDefault();void(id?ativar():solicitar());}}>
 <button type="button" className="btn link" disabled={busy} onClick={onVoltar} style={{justifySelf:'start'}}><ArrowLeft size={16}/> Voltar ao login</button>
 <h2 style={{fontSize:26,fontWeight:900,margin:0}}>Primeiro acesso</h2>
 {concluido?<><p role="status">{mensagem||'Acesso ativado com sucesso.'}</p><button type="button" className="btn primario grande" onClick={onVoltar}>Entrar</button></>:<>
 <p className="muted" style={{margin:0}}>{id?'Informe o código recebido e escolha sua senha definitiva.':'Use seu CPF e a senha inicial fornecida pela associação.'}</p>
 <Campo label="CPF"><input value={maskCpf(cpf)} disabled={!!id||busy} onChange={e=>setCpf(e.target.value)} inputMode="numeric" autoComplete="username" required/></Campo>
 {!id?<Campo label="Senha inicial"><input type="password" value={senha} disabled={busy} onChange={e=>setSenha(e.target.value)} autoComplete="off" required/></Campo>:<>
 <p className="muted peq-txt" role="status">{mensagem}</p>
 <Campo label="Código de confirmação"><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} disabled={busy} onChange={e=>setCodigo(onlyDigits(e.target.value).slice(0,6))} required/></Campo>
 <Campo label="Nova senha pessoal"><input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={nova} disabled={busy} onChange={e=>setNova(e.target.value)} required/></Campo>
 <Campo label="Confirmar nova senha"><input type="password" autoComplete="new-password" minLength={8} maxLength={72} value={confirmacao} disabled={busy} onChange={e=>setConfirmacao(e.target.value)} required/></Campo></>}
 {erro&&<p role="alert" className="erro">{erro}</p>}
 <button className="btn primario grande" disabled={busy}>{busy?'Processando…':id?'Ativar e entrar':'Enviar código'}</button>
 {id&&<button type="button" className="btn link" disabled={busy} onClick={()=>{setId('');setErro('');setCodigo('');setNova('');setConfirmacao('');}}>Solicitar novo código / corrigir CPF</button>}
 <p className="muted peq-txt">O código expira em 10 minutos. Se não tiver acesso ao e-mail cadastrado, procure a secretaria. Contas da equipe e acessos já existentes não são alterados.</p>
 </>}
 </form>;
}
