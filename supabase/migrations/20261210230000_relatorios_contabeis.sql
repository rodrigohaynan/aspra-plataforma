-- Relatórios contábeis (balancete, DRE, balanço, livro caixa...) enviados na Gestão financeira.
-- Arquivos num bucket PRIVADO próprio: só a área financeira lê, por link temporário.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contabil', 'contabil', false, 10485760, array[
  'application/pdf','image/jpeg','image/png',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.ms-excel','text/csv'])
on conflict (id) do nothing;

create policy contabil_ler on storage.objects for select to authenticated
  using (bucket_id = 'contabil' and (select public.ve_financas()));
create policy contabil_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'contabil' and (select public.lanca_despesa()));

create table if not exists public.financeiro_relatorios (
  id uuid primary key default gen_random_uuid(),
  competencia date not null,
  tipo text not null default 'Balancete mensal',
  titulo text not null check (length(trim(titulo)) between 3 and 200),
  arquivo text not null,
  nome_arquivo text,
  tamanho integer,
  observacao text,
  ativo boolean not null default true,
  enviado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists financeiro_relatorios_comp_idx on public.financeiro_relatorios (competencia desc);

create or replace function public.tg_relatorio_autor() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then new.enviado_por := (public.eu_equipe()).nome; new.criado_em := now();
  else new.enviado_por := old.enviado_por; new.criado_em := old.criado_em; new.arquivo := old.arquivo; new.atualizado_em := now(); end if;
  return new;
end $$;
revoke execute on function public.tg_relatorio_autor() from public, anon, authenticated;
create trigger relatorio_autor before insert or update on public.financeiro_relatorios for each row execute function public.tg_relatorio_autor();
create trigger auditoria after insert or update on public.financeiro_relatorios for each row execute function public.tg_auditoria();

alter table public.financeiro_relatorios enable row level security;
revoke all on public.financeiro_relatorios from public, anon, authenticated;
grant select, insert, update on public.financeiro_relatorios to authenticated;
create policy relatorios_ler on public.financeiro_relatorios for select to authenticated using ((select public.ve_financas()));
create policy relatorios_enviar on public.financeiro_relatorios for insert to authenticated with check ((select public.lanca_despesa()));
create policy relatorios_editar on public.financeiro_relatorios for update to authenticated using ((select public.lanca_despesa())) with check ((select public.lanca_despesa()));
