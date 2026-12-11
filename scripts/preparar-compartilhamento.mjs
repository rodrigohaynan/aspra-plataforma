import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadEnv } from 'vite';
const env = {...loadEnv('production',process.cwd(),'VITE_'),...process.env};
const url=env.VITE_SUPABASE_URL||'';
const key=env.VITE_SUPABASE_ANON_KEY||'';
// Somente a chave pública já utilizada pelo frontend, nunca a service_role.
if(key && !key.startsWith('sb_publishable_')){
 let role='';try{role=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role;}catch{}
 if(role!=='anon')throw Error('Compartilhamento requer uma chave pública anon/publishable.');
}
// a página é servida em /noticias/:slug e /parceiros/:id: caminhos relativos (./assets) quebrariam ali
const template=(await readFile('dist/index.html','utf8')).replace(/(src|href)="\.\//g,'$1="/');
await mkdir('netlify/generated',{recursive:true});
await writeFile('netlify/generated/compartilhamento.mjs','export const settings = '+JSON.stringify({url,key,template})+';\n');
