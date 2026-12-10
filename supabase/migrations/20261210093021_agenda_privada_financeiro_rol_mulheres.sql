alter table public.associados add column if not exists genero text check (genero in ('mulher','homem','outro','nao_informado'));
alter table public.filiacoes add column if not exists genero text check (genero in ('mulher','homem','outro','nao_informado'));

create table public.agenda_setorial (
 id uuid primary key default gen_random_uuid(), autor_id uuid not null references public.usuarios_equipe(id),
 setor text not null, titulo text not null check (length(trim(titulo)) between 1 and 180),
 inicio timestamptz not null, fim timestamptz check (fim is null or fim>=inicio),
 local text not null default '', descricao text not null default '',
 visibilidade text not null default 'privado' check (visibilidade in ('privado','diretoria','selecionados')),
 destinatarios uuid[] not null default '{}', cancelado boolean not null default false,
 criado_em timestamptz not null default now(),
 check ((visibilidade='selecionados' and cardinality(destinatarios)>0) or (visibilidade<>'selecionados' and cardinality(destinatarios)=0))
);
alter table public.agenda_setorial enable row level security;
revoke all on public.agenda_setorial from public,anon,authenticated;
grant select,insert,update on public.agenda_setorial to authenticated;
create policy agenda_setorial_ler on public.agenda_setorial for select to authenticated using (
 (select (public.eu_equipe()).id) is not null and (
 autor_id=(select (public.eu_equipe()).id) or
 (visibilidade='diretoria' and ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('presidencia','vice','financeiro','administrativo','comunicacao','juridico','eventos','mulheres'))) or
 (visibilidade='selecionados' and (select (public.eu_equipe()).id)=any(destinatarios))
 ));
create policy agenda_setorial_criar on public.agenda_setorial for insert to authenticated with check (
 autor_id=(select (public.eu_equipe()).id) and setor=(select (public.eu_equipe()).setor));
create policy agenda_setorial_editar on public.agenda_setorial for update to authenticated using (autor_id=(select (public.eu_equipe()).id)) with check (autor_id=(select (public.eu_equipe()).id) and setor=(select (public.eu_equipe()).setor));
create index agenda_setorial_inicio_idx on public.agenda_setorial(inicio);
create trigger auditoria after insert or update on public.agenda_setorial for each row execute function public.tg_auditoria();

create table public.financeiro_lancamentos (
 id uuid primary key default gen_random_uuid(), tipo text not null check(tipo in ('receita','despesa')),
 titulo text not null check(length(trim(titulo)) between 1 and 180), categoria text not null default 'Outros',
 valor numeric(14,2) not null check(valor>0), vencimento date not null,
 realizado_em date, status text not null default 'previsto' check(status in ('previsto','realizado','cancelado')),
 observacao text not null default '', criado_em timestamptz not null default now(),
 check((status='realizado' and realizado_em is not null) or (status<>'realizado' and realizado_em is null))
);
create table public.financeiro_econsig (
 id uuid primary key default gen_random_uuid(), competencia date not null unique check(extract(day from competencia)=1),
 arquivo text not null, quantidade integer not null check(quantidade>0), valor numeric(14,2) not null check(valor>=0),
 criado_em timestamptz not null default now()
);
alter table public.financeiro_lancamentos enable row level security;
alter table public.financeiro_econsig enable row level security;
revoke all on public.financeiro_lancamentos,public.financeiro_econsig from public,anon,authenticated;
grant select,insert,update on public.financeiro_lancamentos,public.financeiro_econsig to authenticated;
create policy financeiro_ler on public.financeiro_lancamentos for select to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('financeiro','presidencia','conselho_fiscal'));
create policy financeiro_criar on public.financeiro_lancamentos for insert to authenticated with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro');
create policy financeiro_editar on public.financeiro_lancamentos for update to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro') with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro');
create policy econsig_ler on public.financeiro_econsig for select to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('financeiro','presidencia','conselho_fiscal'));
create policy econsig_criar on public.financeiro_econsig for insert to authenticated with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro');
create policy econsig_editar on public.financeiro_econsig for update to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro') with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='financeiro');
create trigger auditoria after insert or update on public.financeiro_lancamentos for each row execute function public.tg_auditoria();
create trigger auditoria after insert or update on public.financeiro_econsig for each row execute function public.tg_auditoria();

create or replace function public.rol_mulheres() returns table(id uuid,nome text,nome_guerra text,graduacao text,corporacao text,unidade text,cidade text,situacao text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((select (public.eu_equipe()).admin or (public.eu_equipe()).setor='mulheres'),false) then raise exception 'Acesso negado'; end if;
 return query select a.id,a.nome,a.nome_guerra,a.graduacao,a.corporacao,a.unidade,a.cidade,a.situacao from public.associados a where a.genero='mulher' and a.situacao not in ('desligado','falecido') order by a.nome;
end $$;
revoke all on function public.rol_mulheres() from public,anon,authenticated;
grant execute on function public.rol_mulheres() to authenticated;
create or replace function public.diretorio_agenda() returns table(id uuid,nome text,setor text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or (public.eu_equipe()).id is null then raise exception 'Acesso negado'; end if;
 return query select u.id,u.nome,u.setor from public.usuarios_equipe u where u.ativo and u.auth_user_id is not null order by u.nome;
end $$;
revoke all on function public.diretorio_agenda() from public,anon,authenticated;
grant execute on function public.diretorio_agenda() to authenticated;
