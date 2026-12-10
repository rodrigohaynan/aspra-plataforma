import { settings } from '../generated/compartilhamento.mjs';
const PADRAO='https://aspra-plataforma.netlify.app';
const DESCRICAO='Representação, assessoria jurídica e benefícios para os praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul.';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const texto=(v,n)=>String(v??'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,n);
function imagem(v,origin){try{if(!v||String(v).startsWith('data:'))return origin+'/brand/brasao-contorno-512.png';const u=new URL(v,origin+'/');return u.protocol==='https:'&&!u.username&&!u.password?u.href:origin+'/brand/brasao-contorno-512.png';}catch{return origin+'/brand/brasao-contorno-512.png';}}
export function htmlPreview(template,{titulo,descricao,img,url,tipo,origin}){
 const m=(k,v)=>'<meta property="'+k+'" content="'+esc(v)+'" />';
 const tw=(k,v)=>'<meta name="twitter:'+k+'" content="'+esc(v)+'" />';
 const tags=['<title>'+esc(titulo)+'</title>','<meta name="description" content="'+esc(descricao)+'" />',m('og:type',tipo),m('og:site_name','ASPRA-MS'),m('og:locale','pt_BR'),m('og:url',url),m('og:title',titulo),m('og:description',descricao),m('og:image',img),m('og:image:alt',img===origin+'/brand/brasao-contorno-512.png'?'Brasão oficial da ASPRA-MS':titulo),tw('card','summary_large_image'),tw('title',titulo),tw('description',descricao),tw('image',img),'<link rel="canonical" href="'+esc(url)+'" />'].join('\n');
 return template.replace(/<title>[^]*?<\/title>/i,'').replace(/<meta\b[^>]*(?:property=["']og:[^"']+["']|name=["'](?:twitter:[^"']+|description)["'])[^>]*>/gi,'').replace(/<link\b[^>]*rel=["']canonical["'][^>]*>/gi,'').replace('</head>',()=>tags+'\n</head>');
}
export default async function preview(req,context){
 const u=new URL(req.url);const origin=(()=>{try{return new URL(context?.site?.url||PADRAO).origin;}catch{return PADRAO;}})();
 const news=u.pathname.startsWith('/noticias/');const kind=news?'noticias':'parceiros';const raw=context?.params?.slug||context?.params?.id||u.pathname.split('/')[2]||'';
 let id;try{id=decodeURIComponent(raw);}catch{id='';}
 const valid=news?/^[\p{L}\p{N}_-]{1,220}$/u.test(id):/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
 const url=origin+'/'+kind+'/'+encodeURIComponent(id);
 let row=null,status=404;
 if(valid&&settings.url&&settings.key){
  try{
   const endpoint=new URL('/rest/v1/'+kind,settings.url);
   endpoint.search=new URLSearchParams(news?{select:'titulo,resumo,imagem',slug:'eq.'+id,publicada:'eq.true',publicada_em:'lte.'+new Date().toISOString(),limit:'1'}:{select:'nome,desconto,descricao,logo',id:'eq.'+id,ativo:'eq.true',limit:'1'}).toString();
   const response=await fetch(endpoint,{headers:{apikey:settings.key,...(settings.key.startsWith('sb_publishable_')?{}:{Authorization:'Bearer '+settings.key})},signal:AbortSignal.timeout(5000)});
   if(!response.ok)throw Error('Consulta pública indisponível');
   const data=await response.json();row=Array.isArray(data)?data[0]:null;status=row?200:404;
  }catch{status=503;}
 }else if(valid){status=503;}
 const titulo=row?texto(news?row.titulo:row.nome,180)+' | ASPRA-MS':'ASPRA-MS · União e Justiça';
 const descricao=row?texto(news?row.resumo:row.desconto||row.descricao,220)||DESCRICAO:DESCRICAO;
 const img=imagem(row&&(news?row.imagem:row.logo),origin);
 const html=htmlPreview(settings.template,{titulo,descricao,img,url,tipo:row&&news?'article':'website',origin});
 return new Response(req.method==='HEAD'?null:html,{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'strict-origin-when-cross-origin',...(status!==200?{'X-Robots-Tag':'noindex'}:{})}});
}
export const config={path:['/noticias/:slug','/parceiros/:id']};
