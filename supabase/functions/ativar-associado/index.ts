// Primeiro acesso e nova senha: CPF + código individual (gerado no painel) + senha pessoal.
// Função pública (sem login): publicar com verify_jwt = false. O limite de tentativas fica no banco.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const ORIGENS = /^https:\/\/([\w-]+--)?aspra-plataforma\.netlify\.app$|^https:\/\/(www\.)?asprams\.com\.br$/;
const FALHA = 'CPF ou código não confere, ou o código venceu. Peça um novo código à secretaria.';

async function hash(segredo: string, cpf: string, codigo: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode('aspra-codigo:' + cpf + ':' + codigo)));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  const origem = req.headers.get('origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGENS.test(origem) ? origem : 'https://aspra-plataforma.netlify.app',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  if (origem && !ORIGENS.test(origem)) return json({ error: 'Origem não permitida.' }, 403);
  try {
    const texto = await req.text();
    if (texto.length > 4096) return json({ error: 'Solicitação inválida.' }, 400);
    const b = JSON.parse(texto);
    const cpf = String(b.cpf ?? '').replace(/\D/g, '');
    const codigo = String(b.codigo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const senha = b.novaSenha;
    if (b.acao !== 'usar_codigo') return json({ error: 'Atualize a página e tente de novo.' }, 400);
    if (cpf.length !== 11 || codigo.length !== 8) return json({ error: FALHA }, 400);
    if (typeof senha !== 'string' || senha.length < 8 || new TextEncoder().encode(senha).length > 72 || !/[a-z]/i.test(senha) || !/\d/.test(senha) || /^aspra(ms)?\d*$/i.test(senha) || senha.includes(cpf))
      return json({ error: 'Escolha uma senha de 8 a 72 caracteres, com letras e números, sem o seu CPF.' }, 400);

    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(Deno.env.get('SUPABASE_URL')!, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: certo, error } = await db.rpc('codigo_acesso_usar', { p_cpf: cpf, p_hash: await hash(Deno.env.get('ASPRA_ATIVACAO_HMAC') || service, cpf, codigo) });
    if (error) throw error;
    if (certo !== true) return json({ error: FALHA }, 400);

    const { data: login, error: e2 } = await db.rpc('login_do_cpf', { p_cpf: cpf });
    if (e2) throw e2;
    // Login novo: o gatilho vincular_login liga ao cadastro da equipe e/ou do associado pelo CPF.
    const r = login
      ? await db.auth.admin.updateUserById(login, { password: senha, user_metadata: { trocar_senha: false } })
      : await db.auth.admin.createUser({ email: cpf + '@login.asprams.com.br', password: senha, email_confirm: true });
    if (r.error) throw r.error;
    return json({ ok: true });
  } catch (e) {
    console.error('ativar-associado', e instanceof Error ? e.message : 'falha');
    return json({ error: 'Não foi possível concluir agora. Peça um novo código à secretaria.' }, 500);
  }
});
