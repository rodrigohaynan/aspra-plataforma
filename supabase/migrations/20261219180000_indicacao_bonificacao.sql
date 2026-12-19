-- Indicação por diretor vai ao Financeiro (bonificação). Colunas criadas em 20261219170000 (create table) ou aqui.
alter table public.tramites
  add column if not exists indicado_por text,
  add column if not exists bonificacao_valor numeric(10,2),
  add column if not exists bonificacao_paga_em timestamptz,
  add column if not exists bonificacao_por text;

create or replace function public.tg_tramites_indicacao() returns trigger language plpgsql security definer set search_path='' as $$
declare eu public.usuarios_equipe := public.eu_equipe();
begin
  if tg_op = 'INSERT' then
    new.indicado_por := (select nullif(trim(indicado_por),'') from public.associados where id = new.associado_id);
    new.bonificacao_paga_em := null; new.bonificacao_por := null; new.bonificacao_valor := null;
    return new;
  end if;
  if new.bonificacao_paga_em is distinct from old.bonificacao_paga_em or new.bonificacao_valor is distinct from old.bonificacao_valor then
    if not (coalesce(eu.admin,false) or public.equipe_tem_setor('financeiro')) or old.tipo <> 'inclusao' or old.indicado_por is null then
      raise exception 'Somente o Financeiro registra a bonificação de indicação.';
    end if;
    new.bonificacao_por := case when new.bonificacao_paga_em is null then null else eu.nome end;
  else
    new.bonificacao_por := old.bonificacao_por;
  end if;
  if new.indicado_por is distinct from old.indicado_por and old.bonificacao_paga_em is not null then
    new.indicado_por := old.indicado_por;
  end if;
  return new;
end $$;
revoke execute on function public.tg_tramites_indicacao() from public, anon, authenticated;
drop trigger if exists tramites_indicacao on public.tramites;
drop trigger if exists tramites_zz_indicacao on public.tramites;
-- roda depois de tramites_regras (ordem alfabética)
create trigger tramites_zz_indicacao before insert or update on public.tramites for each row execute function public.tg_tramites_indicacao();

create or replace function public.tg_associado_indicacao() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.indicado_por is distinct from old.indicado_por then
    update public.tramites set indicado_por = nullif(trim(new.indicado_por),'')
     where associado_id = new.id and tipo = 'inclusao' and bonificacao_paga_em is null;
  end if;
  return new;
end $$;
revoke execute on function public.tg_associado_indicacao() from public, anon, authenticated;
drop trigger if exists associado_indicacao on public.associados;
create trigger associado_indicacao after update of indicado_por on public.associados for each row execute function public.tg_associado_indicacao();
