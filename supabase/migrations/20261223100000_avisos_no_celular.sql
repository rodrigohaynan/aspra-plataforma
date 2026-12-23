-- Avisos no celular (Web Push, sem custo): parcerias e eventos.
-- A pessoa liga no próprio aparelho; o envio é feito pela função avisar-celular.
create table public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
create index push_inscricoes_user on public.push_inscricoes (user_id);
create table public.push_envios (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('parceiro','evento')),
  registro_id uuid not null,
  titulo text not null,
  quem text not null,
  dia date not null default (now() at time zone 'America/Campo_Grande')::date,
  criado_em timestamptz not null default now(),
  unique (registro_id, dia)
);
-- o navegador não lê nem grava direto: só pelas funções abaixo
alter table public.push_inscricoes enable row level security;
alter table public.push_envios enable row level security;
revoke all on public.push_inscricoes, public.push_envios from public, anon, authenticated;

-- Par de chaves do envio: criado pela função no primeiro uso. A chave privada nunca sai do servidor.
create table aspra_privado.push_chaves (id int primary key default 1 check (id = 1), publica text not null, privada text not null);
alter table aspra_privado.push_chaves enable row level security;
revoke all on aspra_privado.push_chaves from public, anon, authenticated;

create function public.push_inscrever(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not (public.e_equipe() or public.meu_associado() is not null) then raise exception 'Acesso negado'; end if;
  -- só os serviços de aviso dos navegadores, para o servidor não ser usado contra outros endereços
  if length(p_endpoint) > 1000 or p_endpoint !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+notify\.windows\.com)/' then
    raise exception 'Este navegador não é aceito para avisos.';
  end if;
  if p_p256dh !~ '^[A-Za-z0-9_-]{80,100}$' or p_auth !~ '^[A-Za-z0-9_-]{16,40}$' then raise exception 'Inscrição inválida.'; end if;
  insert into public.push_inscricoes (user_id, endpoint, p256dh, auth) values (auth.uid(), p_endpoint, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  delete from public.push_inscricoes where user_id = auth.uid()
    and id not in (select id from public.push_inscricoes where user_id = auth.uid() order by criado_em desc limit 10);
end $$;
create function public.push_sair(p_endpoint text) returns void language sql security definer set search_path='' as $$
  delete from public.push_inscricoes where endpoint = p_endpoint and user_id = auth.uid()
$$;
revoke all on function public.push_inscrever(text, text, text), public.push_sair(text) from public, anon;
grant execute on function public.push_inscrever(text, text, text), public.push_sair(text) to authenticated;

-- Só o servidor: chaves, próximo lote de aparelhos (sem desligados) e limpeza dos que não existem mais.
create function public.push_chaves(p_publica text default null, p_privada text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  if p_publica is not null and p_privada is not null then
    insert into aspra_privado.push_chaves (publica, privada) values (p_publica, p_privada) on conflict (id) do nothing;
  end if;
  return (select jsonb_build_object('publica', publica, 'privada', privada) from aspra_privado.push_chaves where id = 1);
end $$;
create function public.push_lote(p_depois uuid, p_limite int) returns table(id uuid, endpoint text, p256dh text, auth text)
language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  return query select i.id, i.endpoint, i.p256dh, i.auth from public.push_inscricoes i
    where (p_depois is null or i.id > p_depois)
      and (exists (select 1 from public.usuarios_equipe e where e.auth_user_id = i.user_id and e.ativo)
        or exists (select 1 from public.associados a where a.auth_user_id = i.user_id and a.situacao not in ('desligado','falecido')))
    order by i.id limit least(p_limite, 200);
end $$;
create function public.push_remover(p_ids uuid[]) returns void language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  delete from public.push_inscricoes where id = any(p_ids);
end $$;
-- Registra o aviso; o mesmo item só pode ser avisado uma vez por dia.
create function public.push_registrar(p_tipo text, p_registro uuid, p_titulo text, p_quem text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Acesso negado'; end if;
  insert into public.push_envios (tipo, registro_id, titulo, quem) values (p_tipo, p_registro, p_titulo, p_quem) on conflict (registro_id, dia) do nothing;
  return found;
end $$;
revoke all on function public.push_chaves(text, text), public.push_lote(uuid, int), public.push_remover(uuid[]), public.push_registrar(text, uuid, text, text) from public, anon, authenticated;
grant execute on function public.push_chaves(text, text), public.push_lote(uuid, int), public.push_remover(uuid[]), public.push_registrar(text, uuid, text, text) to service_role;
