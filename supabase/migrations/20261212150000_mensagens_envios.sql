-- Registro de envio das mensagens prontas (cobrança, aniversário...) e imagem opcional nos modelos.
alter table public.modelos add column if not exists imagem text;

create table if not exists public.mensagens_envios (
  id uuid primary key default gen_random_uuid(),
  associado_id uuid not null references public.associados(id) on delete cascade,
  tipo text not null default 'cobranca',
  referencia text not null,           -- AAAA-MM para cobrança, AAAA-MM-DD para aniversário
  com_imagem boolean not null default false,
  enviado_por text,
  enviado_em timestamptz not null default now()
);
create index if not exists mensagens_envios_ref_idx on public.mensagens_envios (tipo, referencia);

create or replace function public.tg_envio_autor() returns trigger language plpgsql security definer set search_path='' as $$
begin new.enviado_por := (public.eu_equipe()).nome; new.enviado_em := now(); return new; end $$;
revoke execute on function public.tg_envio_autor() from public, anon, authenticated;
create trigger envio_autor before insert on public.mensagens_envios for each row execute function public.tg_envio_autor();

alter table public.mensagens_envios enable row level security;
revoke all on public.mensagens_envios from public, anon, authenticated;
grant select, insert on public.mensagens_envios to authenticated;
create policy envios_ler on public.mensagens_envios for select to authenticated using (public.pode_ver('mensagens') or public.pode_ver('associados'));
create policy envios_registrar on public.mensagens_envios for insert to authenticated with check (public.pode_editar('mensagens'));

-- imagens dos modelos de mensagem (pasta mensagens/ do bucket público midia)
create policy midia_mensagens on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'mensagens' and public.pode_editar('mensagens'));
