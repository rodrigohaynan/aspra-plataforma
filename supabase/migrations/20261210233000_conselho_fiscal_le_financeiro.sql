-- O Conselho Fiscal fiscaliza as contas: passa a LER a área financeira
-- (Gestão financeira, Despesas, Fornecedores e Relatórios contábeis). Não lança nem aprova.
create or replace function public.ve_financas() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('financeiro','secretaria','presidencia','vice','conselho_fiscal'), false)
$$;
