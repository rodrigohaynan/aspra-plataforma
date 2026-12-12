-- Aprovação de mídia (em uso): quem produz envia posts, stories, vídeos, mensagens e anúncios;
-- só a Presidência e a Secretaria (ou administradores) aprovam, pedem ajustes ou recusam.
create table if not exists public.aprovacoes_midia (
  id uuid primary key default gen_random_uuid(),
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 30000),
  status text not null default 'aguardando' check (status in ('aguardando','ajustes','aprovado','recusado')),
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists aprovacoes_midia_idx on public.aprovacoes_midia (status, criado_em desc);

create or replace function public.midia_ve() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('presidencia','vice','secretaria','comunicacao'), false)
$$;
create or replace function public.midia_aprova() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('presidencia','secretaria'), false)
$$;
revoke execute on function public.midia_ve(), public.midia_aprova() from public, anon;
grant execute on function public.midia_ve(), public.midia_aprova() to authenticated;

create or replace function public.tg_aprovacoes_midia() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := (public.eu_equipe()).nome; new.criado_em := now();
    if not public.midia_aprova() then new.status := 'aguardando'; end if;
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em; new.atualizado_em := now();
    if new.status is distinct from old.status and not public.midia_aprova() then
      raise exception 'Somente a Presidência e a Secretaria aprovam material.';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_aprovacoes_midia() from public, anon, authenticated;
create trigger aprovacoes_midia_regras before insert or update on public.aprovacoes_midia for each row execute function public.tg_aprovacoes_midia();
create trigger auditoria after insert or update on public.aprovacoes_midia for each row execute function public.tg_auditoria();

alter table public.aprovacoes_midia enable row level security;
revoke all on public.aprovacoes_midia from public, anon, authenticated;
grant select, insert, update on public.aprovacoes_midia to authenticated;
create policy midia_ler on public.aprovacoes_midia for select to authenticated using ((select public.midia_ve()));
create policy midia_enviar on public.aprovacoes_midia for insert to authenticated with check ((select public.midia_ve()));
create policy midia_editar on public.aprovacoes_midia for update to authenticated using ((select public.midia_ve())) with check ((select public.midia_ve()));

-- imagens enviadas para aprovação (bucket público midia, pasta aprovacoes/)
create policy midia_aprovacoes_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'aprovacoes' and (select public.midia_ve()));
