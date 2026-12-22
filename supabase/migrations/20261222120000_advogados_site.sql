-- Time jurídico mostrado no site (carrossel da página inicial). São dados de divulgação: nome, OAB, área e foto.
-- O visitante lê só quem está ativo; o setor Jurídico, a Comunicação e o administrador cadastram.
create or replace function public.edita_advogados() returns boolean language sql stable set search_path='' as $$
  select public.equipe_tem_setor('juridico') or public.equipe_tem_setor('comunicacao')
$$;
revoke all on function public.edita_advogados() from public, anon;
grant execute on function public.edita_advogados() to authenticated;

create table public.advogados (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 3 and 80),
  oab text not null default '' check (length(oab) <= 30),
  area text not null default '' check (length(area) <= 60),
  foto text,
  ordem int not null default 1 check (ordem between 1 and 99),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.advogados enable row level security;
revoke all on public.advogados from public, anon, authenticated;
grant select on public.advogados to anon;
grant select, insert, update, delete on public.advogados to authenticated;
create policy adv_site on public.advogados for select to anon, authenticated using (ativo);
create policy adv_equipe on public.advogados for all to authenticated using ((select public.edita_advogados())) with check ((select public.edita_advogados()));
create policy midia_advogados on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'advogados' and (select public.edita_advogados()));
