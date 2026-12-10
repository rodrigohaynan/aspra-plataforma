-- Despesas e compras com aprovação + cadastro de fornecedores e prestadores.
-- Fluxo: a Secretaria (ou o Financeiro) lança a despesa -> o Financeiro aprova ou recusa
-- -> o Financeiro registra o pagamento. A área financeira fica visível somente para
-- Financeiro, Secretaria, Presidência, Vice-presidência e administradores.

create or replace function public.ve_financas() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('financeiro','secretaria','presidencia','vice'), false)
$$;
create or replace function public.lanca_despesa() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('financeiro','secretaria'), false)
$$;
create or replace function public.aprova_despesa() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) = 'financeiro', false)
$$;
revoke execute on function public.ve_financas(), public.lanca_despesa(), public.aprova_despesa() from public, anon;
grant execute on function public.ve_financas(), public.lanca_despesa(), public.aprova_despesa() to authenticated;

create table if not exists public.fornecedores (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'fornecedor' check (tipo in ('fornecedor','prestador','funcionario','orgao')),
  nome text not null check (length(trim(nome)) between 2 and 180),
  documento text,
  categoria text not null default '',
  contato text, telefone text, email text, chave_pix text,
  observacao text,
  ativo boolean not null default true,
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'despesa' check (tipo in ('despesa','compra')),
  descricao text not null check (length(trim(descricao)) between 3 and 240),
  grupo text not null default 'Administrativas',
  categoria text not null default 'Outros',
  fornecedor_id uuid references public.fornecedores(id) on delete set null,
  valor numeric(12,2) not null check (valor > 0),
  competencia date not null,
  vencimento date,
  forma_pagamento text,
  documento_ref text,
  setor_solicitante text,
  justificativa text,
  status text not null default 'aguardando' check (status in ('aguardando','aprovada','recusada','paga','cancelada')),
  solicitado_por text,
  solicitado_em timestamptz not null default now(),
  aprovado_por text,
  aprovado_em timestamptz,
  motivo_recusa text,
  pago_em date,
  pago_registrado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists despesas_competencia_idx on public.despesas (competencia);
create index if not exists despesas_status_idx on public.despesas (status);

-- Regras do fluxo garantidas no banco (não só na tela).
create or replace function public.tg_despesas_fluxo() returns trigger language plpgsql security definer set search_path='' as $$
declare
  eu public.usuarios_equipe := public.eu_equipe();
  aprova boolean := coalesce(eu.admin, false) or eu.setor = 'financeiro';
begin
  if tg_op = 'INSERT' then
    new.solicitado_por := eu.nome;
    new.solicitado_em := now();
    if not aprova then
      new.status := 'aguardando';
    end if;
    if new.status in ('aprovada','paga') then
      new.aprovado_por := eu.nome; new.aprovado_em := now();
    end if;
    if new.status = 'paga' then
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
    return new;
  end if;

  -- UPDATE
  new.solicitado_por := old.solicitado_por;
  new.solicitado_em := old.solicitado_em;
  new.atualizado_em := now();
  if not aprova then
    -- Secretaria: só corrige o que ainda não foi aprovado, e só pode reenviar ou cancelar.
    if old.status not in ('aguardando','recusada') then
      raise exception 'Despesa já analisada pelo Financeiro: peça a alteração ao Financeiro.';
    end if;
    if new.status not in ('aguardando','cancelada') then
      raise exception 'Somente o Financeiro aprova, recusa ou registra pagamento.';
    end if;
    new.aprovado_por := null; new.aprovado_em := null;
    new.pago_em := null; new.pago_registrado_por := null;
    if new.status = 'aguardando' then new.motivo_recusa := null; end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    if new.status in ('aprovada','recusada') then
      new.aprovado_por := eu.nome; new.aprovado_em := now();
    end if;
    if new.status = 'recusada' and coalesce(trim(new.motivo_recusa),'') = '' then
      raise exception 'Informe o motivo da recusa.';
    end if;
    if new.status = 'paga' then
      if old.status = 'aguardando' then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_despesas_fluxo() from public, anon, authenticated;

drop trigger if exists despesas_fluxo on public.despesas;
create trigger despesas_fluxo before insert or update on public.despesas for each row execute function public.tg_despesas_fluxo();
create trigger auditoria after insert or update on public.despesas for each row execute function public.tg_auditoria();
create trigger auditoria after insert or update on public.fornecedores for each row execute function public.tg_auditoria();

alter table public.fornecedores enable row level security;
alter table public.despesas enable row level security;
revoke all on public.fornecedores, public.despesas from public, anon, authenticated;
grant select, insert, update on public.fornecedores, public.despesas to authenticated;

create policy fornecedores_ler on public.fornecedores for select to authenticated using ((select public.ve_financas()));
create policy fornecedores_criar on public.fornecedores for insert to authenticated with check ((select public.lanca_despesa()));
create policy fornecedores_editar on public.fornecedores for update to authenticated using ((select public.lanca_despesa())) with check ((select public.lanca_despesa()));

create policy despesas_ler on public.despesas for select to authenticated using ((select public.ve_financas()));
create policy despesas_criar on public.despesas for insert to authenticated with check ((select public.lanca_despesa()));
create policy despesas_editar on public.despesas for update to authenticated using ((select public.lanca_despesa())) with check ((select public.lanca_despesa()));

-- Gestão financeira (lançamentos e Econsig): leitura para o mesmo grupo da área financeira.
drop policy if exists financeiro_ler on public.financeiro_lancamentos;
create policy financeiro_ler on public.financeiro_lancamentos for select to authenticated using ((select public.ve_financas()));
drop policy if exists econsig_ler on public.financeiro_econsig;
create policy econsig_ler on public.financeiro_econsig for select to authenticated using ((select public.ve_financas()));
