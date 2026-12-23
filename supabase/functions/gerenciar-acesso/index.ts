// Gera o código individual de acesso (primeiro acesso ou nova senha) de um usuário da equipe
// ou de um associado. O código aparece uma única vez para quem gerou; no banco fica só o hash.
// Só administradores mexem em acessos da equipe, inclusive quando o diretor também é associado.
// Publique com: supabase functions deploy gerenciar-acesso
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Cache-Control': 'no-store',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// sem 0/O, 1/I/L para não confundir na leitura
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const sortear = (n: number) => {
  let s = '';
  while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && s.length < n) s += LETRAS[b % 31];
  return s;
};
async function hash(segredo: string, cpf: string, codigo: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode('aspra-codigo:' + cpf + ':' + codigo)));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const admin = createClient(url, service, { auth: { persistSession: false } });

    const { acao, usuario_equipe_id, associado_id } = await req.json();
    if (acao !== 'gerar_codigo') return json({ error: 'Ação inválida. Atualize a página.' }, 400);
    if (!usuario_equipe_id === !associado_id) return json({ error: 'Informe um cadastro.' }, 400);

    // quem está pedindo?
    const { data: conta } = await comoUsuario.rpc('minha_conta');
    if (!conta || conta.tipo !== 'equipe') return json({ error: 'Sem permissão' }, 403);
    if (usuario_equipe_id && !conta.usuario.admin) return json({ error: 'Só administradores definem acessos da equipe' }, 403);
    if (associado_id) {
      const { data: nivel } = await comoUsuario.rpc('nivel_modulo', { modulo: 'associados' });
      if (nivel !== 'editar') return json({ error: 'Sem permissão para editar associados' }, 403);
    }

    const { data: registro, error: e1 } = await admin.from(usuario_equipe_id ? 'usuarios_equipe' : 'associados').select('cpf').eq('id', usuario_equipe_id ?? associado_id).single();
    if (e1 || !registro) return json({ error: 'Cadastro não encontrado' }, 404);
    const cpf = String(registro.cpf ?? '').replace(/\D/g, '');
    if (cpf.length !== 11) return json({ error: 'Complete o CPF no cadastro antes de liberar o acesso.' }, 400);

    // O login é um só por CPF: a senha do associado que é da equipe também abre o painel.
    if (associado_id && !conta.usuario.admin) {
      const { count, error } = await admin.from('usuarios_equipe').select('id', { count: 'exact', head: true }).eq('cpf', cpf);
      if (error) throw error;
      if (count) return json({ error: 'Esta pessoa também é da equipe. Peça ao administrador para gerar o código.' }, 403);
    }

    // Quem ainda está com a antiga senha inicial comum perde essa senha agora.
    const { data: login, error: e2 } = await admin.rpc('login_do_cpf', { p_cpf: cpf });
    if (e2) throw e2;
    if (login) {
      const { data: x, error } = await admin.auth.admin.getUserById(login);
      if (error) throw error;
      if (x.user?.user_metadata?.trocar_senha === true) {
        const r = await admin.auth.admin.updateUserById(login, { password: sortear(40) });
        if (r.error) throw r.error;
      }
    }

    const codigo = sortear(8);
    const { data: expira, error: e3 } = await admin.rpc('codigo_acesso_criar', { p_cpf: cpf, p_hash: await hash(Deno.env.get('ASPRA_ATIVACAO_HMAC') || service, cpf, codigo), p_por: conta.usuario.id });
    if (e3) throw e3;
    return json({ codigo, expira_em: expira });
  } catch (e) {
    console.error('gerenciar-acesso', e instanceof Error ? e.message : 'falha');
    return json({ error: 'Não foi possível gerar o código agora. Tente novamente.' }, 500);
  }
});
