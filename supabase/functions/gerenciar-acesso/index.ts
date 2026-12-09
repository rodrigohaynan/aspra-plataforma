// Cria ou atualiza o login (CPF + senha) de um usuário da equipe ou de um associado.
// Chamada pelo painel. Só administradores mexem em acessos da equipe; quem edita
// associados pode definir a senha do app de um associado.
// Publique com: supabase functions deploy gerenciar-acesso
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const jwt = req.headers.get('Authorization') ?? '';
    const comoUsuario = createClient(url, anon, { global: { headers: { Authorization: jwt } } });
    const admin = createClient(url, service, { auth: { persistSession: false } });

    const { acao, cpf, senha, usuario_equipe_id, associado_id } = await req.json();
    if (acao !== 'definir_senha') return json({ error: 'Ação inválida' }, 400);
    const d = String(cpf ?? '').replace(/\D/g, '');
    if (d.length !== 11) return json({ error: 'CPF inválido' }, 400);
    if (!senha || String(senha).length < 8) return json({ error: 'A senha precisa de pelo menos 8 caracteres' }, 400);

    // quem está pedindo?
    const { data: conta } = await comoUsuario.rpc('minha_conta');
    if (!conta || conta.tipo !== 'equipe') return json({ error: 'Sem permissão' }, 403);
    if (usuario_equipe_id && !conta.usuario.admin) return json({ error: 'Só administradores definem acessos da equipe' }, 403);
    if (associado_id) {
      const { data: nivel } = await comoUsuario.rpc('nivel_modulo', { modulo: 'associados' });
      if (nivel !== 'editar') return json({ error: 'Sem permissão para editar associados' }, 403);
    }
    const tabela = usuario_equipe_id ? 'usuarios_equipe' : 'associados';
    const id = usuario_equipe_id ?? associado_id;
    if (!id) return json({ error: 'Informe o cadastro' }, 400);

    const { data: registro, error: e1 } = await admin.from(tabela).select('id, cpf, auth_user_id').eq('id', id).single();
    if (e1 || !registro) return json({ error: 'Cadastro não encontrado' }, 404);
    if (String(registro.cpf).replace(/\D/g, '') !== d) return json({ error: 'CPF não confere com o cadastro' }, 400);

    const email = `${d}@login.asprams.com.br`;
    let authId = registro.auth_user_id as string | null;
    if (authId) {
      const { error } = await admin.auth.admin.updateUserById(authId, { password: senha });
      if (error) throw error;
    } else {
      const { data: criado, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
      if (error) {
        // já existe login com este CPF (ex.: associado que também é da equipe): reaproveita
        const { data: lista } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const existente = lista?.users.find((u) => u.email === email);
        if (!existente) throw error;
        authId = existente.id;
        await admin.auth.admin.updateUserById(authId, { password: senha });
      } else authId = criado.user.id;
      const { error: e2 } = await admin.from(tabela).update({ auth_user_id: authId }).eq('id', id);
      if (e2) throw e2;
    }
    return json({ ok: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
