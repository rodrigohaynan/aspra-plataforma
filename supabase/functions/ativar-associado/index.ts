import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
const origin='https://aspra-plataforma.netlify.app';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json; charset=utf-8'}});
const initial='asprams123';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const generic='Se o cadastro estiver apto, o código será enviado ao e-mail cadastrado. Confira também o spam.';
const cpfValido=(v:string)=>{if(!/^\d{11}$/.test(v)||/^([0-9])\1{10}$/.test(v))return false;for(const n of [9,10]){let s=0;for(let i=0;i<n;i++)s+=Number(v[i])*(n+1-i);let d=(s*10)%11;if(d===10)d=0;if(d!==Number(v[n]))return false;}return true;};
const codigo=()=>{const a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=4294000000);return String(a[0]%1000000).padStart(6,'0');};
async function hash(secret:string,cpf:string,c:string){const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode('aspra-ativacao:'+cpf+':'+c)));return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'Método não permitido.'},405);
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return json({error:'Origem não permitida.'},403);
 try{
  const raw=await req.text();if(raw.length>4096)return json({error:'Solicitação inválida.'},400);
  const b=JSON.parse(raw);const cpf=String(b.cpf??'').replace(/\D/g,'');
  if(!cpfValido(cpf))return json({error:'Confira o CPF.'},400);
  const url=Deno.env.get('SUPABASE_URL'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),mailKey=Deno.env.get('RESEND_API_KEY'),from=Deno.env.get('ASPRA_EMAIL_REMETENTE');
  if(!url||!service||!mailKey||!from)return json({error:'O envio automático de códigos ainda não está disponível. Fale com a secretaria.'},503);
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const segredo=Deno.env.get('ASPRA_ATIVACAO_HMAC')||service;
  if(b.acao==='solicitar'){
   if(b.senhaInicial!==initial)return json({error:'Confira a senha inicial.'},400);
   const c=codigo();const h=await hash(segredo,cpf,c);
   const {data,error}=await db.rpc('ativacao_solicitar',{p_cpf:cpf,p_hash:h});
   if(error)throw Error('Falha ao reservar código');
   if(!data)return json({error:'Aguarde antes de solicitar outro código.'},429);
   if(data.email){
    try{
     const resp=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+mailKey,'Content-Type':'application/json'},body:JSON.stringify({from,to:[data.email],subject:'Código de primeiro acesso — ASPRA-MS',text:'Seu código de ativação é '+c+'. Ele expira em 10 minutos. Não compartilhe este código. Se você não solicitou o acesso, ignore esta mensagem.'}),signal:AbortSignal.timeout(10000)});
     if(!resp.ok)console.error('Falha no envio de ativação: HTTP '+resp.status);
    }catch{console.error('Falha de comunicação com o serviço de e-mail');}
   }
   return json({id:data.id,mensagem:generic});
  }
  if(b.acao==='ativar'){
   const c=String(b.codigo??''),senha=b.novaSenha;
   if(!uuid.test(String(b.id??''))||!/^\d{6}$/.test(c)||typeof senha!=='string'||senha.length<8||senha.length>72||new TextEncoder().encode(senha).length>72||senha.toLowerCase()===initial)return json({error:'Confira o código e escolha uma senha pessoal de 8 a 72 caracteres, diferente da inicial.'},400);
   const {data,error}=await db.rpc('ativacao_validar',{p_cpf:cpf,p_id:b.id,p_hash:await hash(segredo,cpf,c)});
   if(error)throw Error('Falha na validação');
   if(!data)return json({error:'Código inválido, expirado ou acesso já ativado. Solicite outro código se necessário.'},400);
   // Cria apenas uma conta nova. Nunca redefinir credenciais de uma conta existente.
   const {data:criado,error:ce}=await db.auth.admin.createUser({email:cpf+'@login.asprams.com.br',password:senha,email_confirm:true});
   if(ce||!criado.user)return json({error:'Não foi possível ativar este cadastro. Se já possui acesso, entre normalmente; caso contrário, fale com a secretaria.'},409);
   const uid=criado.user.id;
   const {data:vinculado,error:ve}=await db.rpc('ativacao_vincular',{p_cpf:cpf,p_associado:data.id,p_email:data.email,p_auth:uid});
   if(ve||vinculado!==true){
    // Não apagar conta possivelmente vinculada se houve falha de transporte.
    if(!ve&&vinculado===false)await db.auth.admin.deleteUser(uid);
    return json({error:'Não foi possível concluir o vínculo. Fale com a secretaria.'},409);
   }
   return json({ok:true});
  }
  return json({error:'Ação inválida.'},400);
 }catch{console.error('Falha interna na ativação');return json({error:'Não foi possível concluir agora. Tente novamente mais tarde.'},500);}
});