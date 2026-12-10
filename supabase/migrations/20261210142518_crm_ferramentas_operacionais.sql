create table public.crm_operacoes (
 id uuid primary key default gen_random_uuid(),
 ferramenta text not null check(ferramenta in ('patrimonio','protocolos','projetos_sociais','acoes_mulheres','relatorio_juridico','editorial','deliberacoes','delegacoes','fiscalizacao','fass_programas','consultas','regional','sessoes_recursos')),
 dados jsonb not null check(jsonb_typeof(dados)='object' and octet_length(dados::text)<=12000),
 criado_em timestamptz not null default now()
);
alter table public.crm_operacoes enable row level security;
revoke all on public.crm_operacoes from public,anon,authenticated;
grant select,insert,update on public.crm_operacoes to authenticated;
create function public.crm_pode_operar(f text) returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce((public.eu_equipe()).admin or case (public.eu_equipe()).setor
 when 'presidencia' then f in ('deliberacoes','delegacoes')
 when 'vice' then f='delegacoes'
 when 'administrativo' then f in ('patrimonio','protocolos')
 when 'secretaria' then f='protocolos'
 when 'eventos' then f='projetos_sociais'
 when 'mulheres' then f='acoes_mulheres'
 when 'juridico' then f='relatorio_juridico'
 when 'comunicacao' then f='editorial'
 when 'conselho_fiscal' then f='fiscalizacao'
 when 'fass' then f='fass_programas'
 when 'conselho_consultivo' then f='consultas'
 when 'regionais' then f='regional'
 when 'conselho_recursos' then f='sessoes_recursos'
 else false end,false)
$$;
revoke all on function public.crm_pode_operar(text) from public,anon;
grant execute on function public.crm_pode_operar(text) to authenticated;
create policy operacoes_ler on public.crm_operacoes for select to authenticated using (public.crm_pode_operar(ferramenta) or ((select (public.eu_equipe()).setor)='conselho_fiscal' and ferramenta='patrimonio'));
create policy operacoes_incluir on public.crm_operacoes for insert to authenticated with check(public.crm_pode_operar(ferramenta));
create policy operacoes_editar on public.crm_operacoes for update to authenticated using(public.crm_pode_operar(ferramenta)) with check(public.crm_pode_operar(ferramenta));
create function public.crm_operacao_imutavel() returns trigger language plpgsql set search_path='' as $$begin new.ferramenta:=old.ferramenta;new.criado_em:=old.criado_em;return new;end$$;
revoke all on function public.crm_operacao_imutavel() from public,anon,authenticated;
create trigger crm_operacao_imutavel before update on public.crm_operacoes for each row execute function public.crm_operacao_imutavel();
create trigger auditoria after insert or update on public.crm_operacoes for each row execute function public.tg_auditoria();
create index crm_operacoes_ferramenta_idx on public.crm_operacoes(ferramenta,criado_em);
create unique index crm_patrimonio_codigo on public.crm_operacoes(lower(trim(dados->>'codigo'))) where ferramenta='patrimonio' and nullif(trim(dados->>'codigo'),'') is not null;
create unique index crm_juridico_competencia on public.crm_operacoes((dados->>'mes')) where ferramenta='relatorio_juridico';
create unique index crm_protocolos_codigo on public.crm_operacoes(lower(trim(dados->>'codigo'))) where ferramenta='protocolos' and nullif(trim(dados->>'codigo'),'') is not null;
