alter table public.usuarios_equipe drop constraint usuarios_equipe_setor_check;
alter table public.usuarios_equipe add constraint usuarios_equipe_setor_check check (setor in ('presidencia','vice','secretaria','financeiro','administrativo','juridico','eventos','mulheres','conselho_fiscal','comunicacao','fass','conselho_consultivo','regionais','conselho_recursos'));
create table public.demandas_setoriais (
 id uuid primary key default gen_random_uuid(),
 setor text not null check (setor in ('presidencia','vice','secretaria','financeiro','administrativo','juridico','eventos','mulheres','conselho_fiscal','comunicacao','fass','conselho_consultivo','regionais','conselho_recursos')),
 categoria text not null check (char_length(categoria) between 1 and 100),
 titulo text not null check (char_length(titulo) between 1 and 180),
 descricao text not null default '' check (char_length(descricao) <= 3000),
 status text not null default 'pendente' check (status in ('pendente','andamento','concluida','arquivada')),
 prioridade text not null default 'normal' check (prioridade in ('normal','alta')),
 prazo date,
 criado_em timestamptz not null default now(),
 atualizado_em timestamptz not null default now(),
 criado_por uuid default auth.uid(),
 atualizado_por uuid default auth.uid()
);
alter table public.demandas_setoriais enable row level security;
revoke all on public.demandas_setoriais from public, anon, authenticated;
grant select,insert,update on public.demandas_setoriais to authenticated;
create policy demanda_ler on public.demandas_setoriais for select to authenticated using ((select (public.eu_equipe()).id) is not null and ((select (public.eu_equipe()).admin) or setor=(select (public.eu_equipe()).setor)));
create policy demanda_inserir on public.demandas_setoriais for insert to authenticated with check ((select (public.eu_equipe()).id) is not null and ((select (public.eu_equipe()).admin) or setor=(select (public.eu_equipe()).setor)));
create policy demanda_editar on public.demandas_setoriais for update to authenticated using ((select (public.eu_equipe()).id) is not null and ((select (public.eu_equipe()).admin) or setor=(select (public.eu_equipe()).setor))) with check ((select (public.eu_equipe()).id) is not null and ((select (public.eu_equipe()).admin) or setor=(select (public.eu_equipe()).setor)));
create index demandas_setoriais_setor_status_idx on public.demandas_setoriais(setor,status,prazo);
create function public.tg_demanda_metadados() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if tg_op='INSERT' then new.criado_em:=now(); new.criado_por:=auth.uid();
 else new.criado_em:=old.criado_em; new.criado_por:=old.criado_por; new.setor:=old.setor; end if;
 new.atualizado_em:=now(); new.atualizado_por:=auth.uid(); return new;
end $$;
revoke execute on function public.tg_demanda_metadados() from public, anon, authenticated;
create trigger demanda_metadados before insert or update on public.demandas_setoriais for each row execute function public.tg_demanda_metadados();
create trigger auditoria after insert or update on public.demandas_setoriais for each row execute function public.tg_auditoria();
