-- Despesas mensais (contas que se repetem) e previsão do caixa.
-- Aplicar depois de 20261223090000. Não altera nem apaga nenhum lançamento existente.

create table public.despesas_mensais (
  id uuid primary key default gen_random_uuid(),
  descricao text not null check (length(trim(descricao)) between 3 and 240),
  grupo text not null default 'Outras despesas',
  categoria text not null default 'Outros',
  fornecedor_id uuid references public.fornecedores(id) on delete set null,
  valor numeric(12,2) not null check (valor > 0),
  variavel boolean not null default false,
  dia_vencimento smallint not null check (dia_vencimento between 1 and 31),
  vence_mes_seguinte boolean not null default false,
  forma_pagamento text,
  inicio date not null check (extract(day from inicio) = 1),
  fim date check (extract(day from fim) = 1),
  ativo boolean not null default true,
  observacao text check (length(observacao) <= 1000),
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  check (fim is null or fim >= inicio)
);
alter table public.despesas_mensais enable row level security;
revoke all on public.despesas_mensais from public, anon, authenticated;
grant select, insert, update on public.despesas_mensais to authenticated;
create policy mensais_ler on public.despesas_mensais for select to authenticated using ((select public.ve_financas()));
create policy mensais_criar on public.despesas_mensais for insert to authenticated with check ((select public.lanca_despesa()));
create policy mensais_editar on public.despesas_mensais for update to authenticated using ((select public.lanca_despesa())) with check ((select public.lanca_despesa()));

create function public.tg_despesas_mensais() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then new.criado_por := (public.eu_equipe()).nome; new.criado_em := now();
  else new.criado_por := old.criado_por; new.criado_em := old.criado_em; new.atualizado_em := now(); end if;
  return new;
end $$;
revoke execute on function public.tg_despesas_mensais() from public, anon, authenticated;
create trigger mensais_autor before insert or update on public.despesas_mensais for each row execute function public.tg_despesas_mensais();
create trigger auditoria after insert or update on public.despesas_mensais for each row execute function public.tg_auditoria();

-- Cada mês da conta é uma linha comum de "despesas", na mesma fila de aprovação do Financeiro.
alter table public.despesas add column mensal_id uuid references public.despesas_mensais(id) on delete set null;
create unique index despesas_mensal_unica on public.despesas (mensal_id, competencia) where mensal_id is not null and status <> 'cancelada';

create function public.tg_despesas_mensal() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'UPDATE' then
    if new.mensal_id is not null then new.mensal_id := old.mensal_id; end if;
  elsif new.solicitante_id is not null then
    new.mensal_id := null; -- pedido de diretor não ocupa a vaga da conta mensal
  end if;
  if new.mensal_id is not null and new.status <> 'cancelada' and exists (
    select 1 from public.despesas d where d.mensal_id = new.mensal_id and d.competencia = new.competencia and d.status <> 'cancelada' and d.id <> new.id
  ) then raise exception 'Esta despesa mensal já foi lançada neste mês.'; end if;
  return new;
end $$;
revoke execute on function public.tg_despesas_mensal() from public, anon, authenticated;
-- o nome vem depois de "despesas_fluxo", que define o solicitante e a situação
create trigger despesas_mensal before insert or update on public.despesas for each row execute function public.tg_despesas_mensal();

-- Saldo e receita prevista: só o Financeiro informa. Começa vazio, sem valor presumido.
create table public.caixa_config (
  id int primary key default 1 check (id = 1),
  saldo numeric(14,2),
  saldo_em date,
  receita_mensal numeric(14,2) check (receita_mensal >= 0),
  receita_dia smallint check (receita_dia between 1 and 31),
  reserva numeric(14,2) check (reserva >= 0),
  atualizado_por text,
  atualizado_em timestamptz,
  check ((saldo is null) = (saldo_em is null))
);
insert into public.caixa_config (id) values (1);
alter table public.caixa_config enable row level security;
revoke all on public.caixa_config from public, anon, authenticated;
grant select, update on public.caixa_config to authenticated;
create policy caixa_ler on public.caixa_config for select to authenticated using ((select public.ve_financas()));
create policy caixa_editar on public.caixa_config for update to authenticated using ((select public.aprova_despesa())) with check ((select public.aprova_despesa()));

create function public.tg_caixa_config() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.saldo_em > (now() at time zone 'America/Campo_Grande')::date then raise exception 'A data do saldo não pode ser futura.'; end if;
  new.atualizado_por := (public.eu_equipe()).nome; new.atualizado_em := now();
  return new;
end $$;
revoke execute on function public.tg_caixa_config() from public, anon, authenticated;
create trigger caixa_autor before update on public.caixa_config for each row execute function public.tg_caixa_config();
create trigger auditoria after update on public.caixa_config for each row execute function public.tg_auditoria();
