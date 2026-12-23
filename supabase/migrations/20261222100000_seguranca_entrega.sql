-- Segurança para a entrega: cada setor lê só o que precisa, login não muda de dono pela API
-- e primeiro acesso por código individual (sem senha comum a todos).

-- 1) Cadastro completo de associados: só quem tem o módulo Associados, Importar ou Filiações.
drop policy if exists assoc_equipe_ler on public.associados;
create policy assoc_equipe_ler on public.associados for select to authenticated
  using ((select public.pode_ver('associados')) or (select public.pode_editar('importar')) or (select public.pode_editar('filiacoes')));

-- Quem só envia mensagens e parabéns recebe o mínimo: sem CPF, matrícula, endereço, foto ou dependentes.
create or replace function public.associados_contato()
returns table(id uuid, nome text, nome_guerra text, graduacao text, corporacao text, unidade text, nascimento date, telefone text, situacao text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.pode_ver('mensagens') or public.equipe_tem_setor('comunicacao')) then raise exception 'Acesso negado'; end if;
  return query select a.id, a.nome, a.nome_guerra, a.graduacao, a.corporacao, a.unidade, a.nascimento, a.telefone, a.situacao
    from public.associados a order by a.nome;
end $$;
revoke all on function public.associados_contato() from public, anon, authenticated;
grant execute on function public.associados_contato() to authenticated;

-- 2) CPF da equipe: só para quem administra acessos, e o próprio registro.
drop policy if exists equipe_ler on public.usuarios_equipe;
create policy equipe_ler on public.usuarios_equipe for select to authenticated
  using (auth_user_id = (select auth.uid()) or (select public.pode_ver('usuarios')));

-- 3) Filiações e ofícios deixam de abrir para todo setor que tem o painel inicial.
drop policy if exists fil_ler on public.filiacoes;
create policy fil_ler on public.filiacoes for select to authenticated using ((select public.pode_ver('filiacoes')));
drop policy if exists of_ler on public.oficios;
create policy of_ler on public.oficios for select to authenticated using ((select public.pode_ver('oficios')));

-- 4) Ninguém liga um cadastro ao login de outra pessoa pela API (só o servidor faz isso).
create or replace function public.tg_a_protege_login() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.role() in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then new.auth_user_id := null; else new.auth_user_id := old.auth_user_id; end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_a_protege_login() from public, anon, authenticated;
drop trigger if exists a_protege_login on public.associados;
create trigger a_protege_login before insert or update on public.associados for each row execute function public.tg_a_protege_login();
drop trigger if exists a_protege_login on public.usuarios_equipe;
create trigger a_protege_login before insert or update on public.usuarios_equipe for each row execute function public.tg_a_protege_login();

-- 5) Visitante: só as permissões que o site usa.
revoke all on all tables in schema public from anon;
grant select on public.noticias, public.eventos, public.parceiros to anon;
grant insert on public.filiacoes, public.contatos_site to anon;
-- As imagens públicas continuam abrindo por link; só a listagem dos arquivos fica para a equipe.
drop policy if exists midia_ler on storage.objects;
create policy midia_ler on storage.objects for select to authenticated using (bucket_id = 'midia' and (select public.e_equipe()));

-- 6) Código individual de primeiro acesso ou de nova senha: guardado só como hash, uso único, 5 tentativas, 7 dias.
create table aspra_privado.codigos_acesso (
  id uuid primary key default gen_random_uuid(),
  cpf text not null,
  codigo_hash text not null,
  tentativas integer not null default 0,
  usado_em timestamptz,
  expira_em timestamptz not null default now() + interval '7 days',
  criado_por uuid,
  criado_em timestamptz not null default now()
);
alter table aspra_privado.codigos_acesso enable row level security;
revoke all on aspra_privado.codigos_acesso from public, anon, authenticated;
create index codigos_acesso_cpf on aspra_privado.codigos_acesso (cpf, criado_em desc);

create function public.codigo_acesso_criar(p_cpf text, p_hash text, p_por uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  update aspra_privado.codigos_acesso set usado_em = now() where cpf = p_cpf and usado_em is null;
  insert into aspra_privado.codigos_acesso (cpf, codigo_hash, criado_por) values (p_cpf, p_hash, p_por) returning expira_em into v;
  return v;
end $$;

-- Confere o código e já o consome. Cada erro conta uma tentativa.
create function public.codigo_acesso_usar(p_cpf text, p_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare c aspra_privado.codigos_acesso;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  select * into c from aspra_privado.codigos_acesso where cpf = p_cpf and usado_em is null order by criado_em desc limit 1 for update;
  if not found or c.tentativas >= 5 or c.expira_em < now() then return false; end if;
  if c.codigo_hash is distinct from p_hash then
    update aspra_privado.codigos_acesso set tentativas = tentativas + 1 where id = c.id;
    return false;
  end if;
  if not exists (select 1 from public.usuarios_equipe where cpf = p_cpf and ativo)
     and not exists (select 1 from public.associados where cpf = p_cpf and situacao not in ('desligado', 'falecido')) then return false; end if;
  update aspra_privado.codigos_acesso set usado_em = now() where id = c.id;
  return true;
end $$;

-- Login existente de um CPF (procura direto, sem limite de páginas da API).
create function public.login_do_cpf(p_cpf text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  return (select id from auth.users where lower(email) = p_cpf || '@login.asprams.com.br' limit 1);
end $$;
revoke all on function public.codigo_acesso_criar(text, text, uuid), public.codigo_acesso_usar(text, text), public.login_do_cpf(text) from public, anon, authenticated;
grant execute on function public.codigo_acesso_criar(text, text, uuid), public.codigo_acesso_usar(text, text), public.login_do_cpf(text) to service_role;
