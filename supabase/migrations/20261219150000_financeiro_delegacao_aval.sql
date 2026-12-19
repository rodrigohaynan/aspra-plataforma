-- Gestão financeira do Diretor Financeiro: delega funções à Secretaria, pede aval do Presidente
-- e o Conselho Fiscal acompanha (somente leitura) os registros lançados.

create table if not exists public.financeiro_config (
  id int primary key default 1 check (id = 1),
  secretaria_ver boolean not null default true,
  secretaria_lancar boolean not null default true,
  secretaria_fornecedores boolean not null default true,
  secretaria_relatorios boolean not null default false,
  aval_acima numeric(12,2),            -- null: só quando o Financeiro pedir; 0: toda despesa aprovada
  atualizado_por text,
  atualizado_em timestamptz
);
insert into public.financeiro_config (id) values (1) on conflict (id) do nothing;

create or replace function public.cfg_fin(campo text) returns boolean language sql stable security definer set search_path='' as $$
  select coalesce((select case campo when 'ver' then secretaria_ver when 'lancar' then secretaria_lancar
    when 'fornecedores' then secretaria_fornecedores when 'relatorios' then secretaria_relatorios end
    from public.financeiro_config where id = 1), false)
$$;
revoke execute on function public.cfg_fin(text) from public, anon;
grant execute on function public.cfg_fin(text) to authenticated;

create or replace function public.ve_financas() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin)
    or (select (public.eu_equipe()).setor) in ('financeiro','presidencia','vice','conselho_fiscal')
    or (public.equipe_tem_setor('secretaria') and public.cfg_fin('ver')), false)
$$;
create or replace function public.lanca_despesa() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) = 'financeiro'
    or (public.equipe_tem_setor('secretaria') and public.cfg_fin('lancar')), false)
$$;
create or replace function public.cadastra_fornecedor() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) = 'financeiro'
    or (public.equipe_tem_setor('secretaria') and public.cfg_fin('fornecedores')), false)
$$;
create or replace function public.envia_contabil() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) = 'financeiro'
    or (public.equipe_tem_setor('secretaria') and public.cfg_fin('relatorios')), false)
$$;
create or replace function public.da_aval() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) = 'presidencia', false)
$$;
revoke execute on function public.cadastra_fornecedor(), public.envia_contabil(), public.da_aval() from public, anon;
grant execute on function public.cadastra_fornecedor(), public.envia_contabil(), public.da_aval() to authenticated;

alter table public.financeiro_config enable row level security;
revoke all on public.financeiro_config from public, anon, authenticated;
grant select, update on public.financeiro_config to authenticated;
drop policy if exists fin_config_ler on public.financeiro_config;
create policy fin_config_ler on public.financeiro_config for select to authenticated using ((select (public.eu_equipe()).id) is not null);
drop policy if exists fin_config_editar on public.financeiro_config;
create policy fin_config_editar on public.financeiro_config for update to authenticated
  using ((select public.aprova_despesa())) with check ((select public.aprova_despesa()));
create or replace function public.tg_fin_config() returns trigger language plpgsql security definer set search_path='' as $$
begin new.atualizado_por := (public.eu_equipe()).nome; new.atualizado_em := now(); return new; end $$;
revoke execute on function public.tg_fin_config() from public, anon, authenticated;
drop trigger if exists fin_config_autor on public.financeiro_config;
create trigger fin_config_autor before update on public.financeiro_config for each row execute function public.tg_fin_config();
drop trigger if exists auditoria on public.financeiro_config;
create trigger auditoria after update on public.financeiro_config for each row execute function public.tg_auditoria();

-- Aval do Presidente nas despesas
alter table public.despesas
  add column if not exists aval_status text check (aval_status in ('pendente','aprovado','negado')),
  add column if not exists aval_pedido_por text,
  add column if not exists aval_pedido_em timestamptz,
  add column if not exists aval_por text,
  add column if not exists aval_em timestamptz,
  add column if not exists aval_obs text;

create or replace function public.tg_despesas_fluxo() returns trigger language plpgsql security definer set search_path='' as $$
declare
  eu public.usuarios_equipe := public.eu_equipe();
  aprova boolean := coalesce(eu.admin, false) or eu.setor = 'financeiro';
  presidente boolean := coalesce(eu.admin, false) or eu.setor = 'presidencia';
  limite numeric := (select aval_acima from public.financeiro_config where id = 1);
  novo_aval text; obs text;
begin
  if tg_op = 'INSERT' then
    new.solicitado_por := eu.nome;
    new.solicitado_em := now();
    new.aval_status := null; new.aval_por := null; new.aval_em := null; new.aval_pedido_por := null; new.aval_pedido_em := null;
    if not aprova then new.status := 'aguardando'; end if;
    if new.status = 'paga' and limite is not null and new.valor > limite and not presidente then
      raise exception 'Despesa acima de R$ % precisa do aval do Presidente antes do pagamento.', limite;
    end if;
    if new.status in ('aprovada','paga') then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
    if new.status = 'aprovada' and limite is not null and new.valor > limite then
      new.aval_status := 'pendente'; new.aval_pedido_por := eu.nome; new.aval_pedido_em := now();
    end if;
    if new.status = 'paga' then
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
    return new;
  end if;

  new.solicitado_por := old.solicitado_por;
  new.solicitado_em := old.solicitado_em;

  -- Presidente (sem ser Financeiro): só dá ou nega o aval pedido; o resto da despesa não muda
  if presidente and not aprova then
    novo_aval := new.aval_status; obs := new.aval_obs;
    new := old;
    if novo_aval is distinct from old.aval_status then
      if old.aval_status is distinct from 'pendente' or novo_aval not in ('aprovado','negado') then
        raise exception 'Não há pedido de aval pendente nesta despesa.';
      end if;
      if novo_aval = 'negado' and coalesce(trim(obs),'') = '' then
        raise exception 'Informe o motivo ao negar o aval.';
      end if;
      new.aval_status := novo_aval; new.aval_obs := nullif(trim(obs),''); new.aval_por := eu.nome; new.aval_em := now();
    end if;
    new.atualizado_em := now();
    return new;
  end if;

  new.atualizado_em := now();

  -- Secretaria (delegada): só mexe em despesas ainda não analisadas
  if not aprova then
    if old.status not in ('aguardando','recusada') then
      raise exception 'Despesa já analisada pelo Financeiro: peça a alteração ao Financeiro.';
    end if;
    if new.status not in ('aguardando','cancelada') then
      raise exception 'Somente o Financeiro aprova, recusa ou registra pagamento.';
    end if;
    new.aprovado_por := null; new.aprovado_em := null;
    new.pago_em := null; new.pago_registrado_por := null;
    new.aval_status := old.aval_status; new.aval_obs := old.aval_obs; new.aval_por := old.aval_por; new.aval_em := old.aval_em;
    new.aval_pedido_por := old.aval_pedido_por; new.aval_pedido_em := old.aval_pedido_em;
    if new.status = 'aguardando' then new.motivo_recusa := null; end if;
    return new;
  end if;

  -- Financeiro: pede o aval; só o Presidente dá ou nega
  if new.aval_status is distinct from old.aval_status then
    if new.aval_status = 'pendente' then
      new.aval_pedido_por := eu.nome; new.aval_pedido_em := now(); new.aval_por := null; new.aval_em := null; new.aval_obs := null;
    elsif new.aval_status in ('aprovado','negado') and not presidente then
      raise exception 'Somente o Presidente dá ou nega o aval.';
    elsif new.aval_status in ('aprovado','negado') then
      new.aval_por := eu.nome; new.aval_em := now();
    end if;
  else
    new.aval_por := old.aval_por; new.aval_em := old.aval_em; new.aval_pedido_por := old.aval_pedido_por; new.aval_pedido_em := old.aval_pedido_em;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('aprovada','recusada') then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
    if new.status = 'recusada' and coalesce(trim(new.motivo_recusa),'') = '' then
      raise exception 'Informe o motivo da recusa.';
    end if;
    if new.status = 'aprovada' and new.aval_status is null and limite is not null and new.valor > limite then
      new.aval_status := 'pendente'; new.aval_pedido_por := eu.nome; new.aval_pedido_em := now();
    end if;
    if new.status = 'paga' then
      if new.aval_status in ('pendente','negado') and not presidente then
        raise exception 'Esta despesa está aguardando ou teve o aval do Presidente negado.';
      end if;
      if new.aval_status is null and limite is not null and new.valor > limite and not presidente then
        raise exception 'Despesa acima de R$ % precisa do aval do Presidente antes do pagamento.', limite;
      end if;
      if old.status = 'aguardando' then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_despesas_fluxo() from public, anon, authenticated;

-- Presidente pode atualizar despesas (o gatilho só deixa mudar o aval)
drop policy if exists despesas_aval on public.despesas;
create policy despesas_aval on public.despesas for update to authenticated
  using ((select public.da_aval())) with check ((select public.da_aval()));

-- Fornecedores e relatórios contábeis seguem a delegação
drop policy if exists fornecedores_criar on public.fornecedores;
create policy fornecedores_criar on public.fornecedores for insert to authenticated with check ((select public.cadastra_fornecedor()));
drop policy if exists fornecedores_editar on public.fornecedores;
create policy fornecedores_editar on public.fornecedores for update to authenticated using ((select public.cadastra_fornecedor())) with check ((select public.cadastra_fornecedor()));
drop policy if exists relatorios_enviar on public.financeiro_relatorios;
create policy relatorios_enviar on public.financeiro_relatorios for insert to authenticated with check ((select public.envia_contabil()));
drop policy if exists relatorios_editar on public.financeiro_relatorios;
create policy relatorios_editar on public.financeiro_relatorios for update to authenticated using ((select public.envia_contabil())) with check ((select public.envia_contabil()));
drop policy if exists contabil_enviar on storage.objects;
create policy contabil_enviar on storage.objects for insert to authenticated with check (bucket_id = 'contabil' and (select public.envia_contabil()));
