alter table public.usuarios_equipe add column setores_adicionais text[] not null default '{}';
alter table public.usuarios_equipe add constraint usuarios_setores_adicionais_validos check (setores_adicionais <@ array['presidencia','vice','secretaria','financeiro','administrativo','juridico','eventos','mulheres','conselho_fiscal','comunicacao','fass','conselho_consultivo','regionais','conselho_recursos']::text[] and not (setor=any(setores_adicionais)));
with d(nome,cargo,setor) as (values ('Eduardo Ferreira dos Santos','Presidente','presidencia'),
('Albertino Antonio Neves Junior','Vice-presidente','vice'),
('Zenilza Sampaio de Oliveira','Diretora Administrativa','administrativo'),
('Claudionor Narciso Roa','Diretor Financeiro','financeiro'),
('Cláudio Benites da Silva','Diretor de Eventos','eventos'),
('Nathalia Teixeira Ferreira','Diretora de Mulheres','mulheres'),
('Nilson Vera da Silva','Presidente do Conselho Fiscal','conselho_fiscal'),
('Paulo Rodrigo Rodrigues dos Santos','Vice-presidente do Conselho Fiscal','conselho_fiscal'),
('Sinaya Raphaela Holsbach','Secretária do Conselho Fiscal','conselho_fiscal')), seguros as (
select d.*,a.cpf from d join public.associados a on public.qds_normalizar_nome(a.nome)=public.qds_normalizar_nome(d.nome)
where a.situacao='ativo' and public.qds_cpf_valido(a.cpf) and (select count(*) from public.associados b where public.qds_normalizar_nome(b.nome)=public.qds_normalizar_nome(d.nome))=1 and not exists(select 1 from public.usuarios_equipe u where u.cpf=a.cpf or public.qds_normalizar_nome(u.nome)=public.qds_normalizar_nome(d.nome))
)
insert into public.usuarios_equipe(nome,cpf,cargo,setor,admin,ativo,permissoes,setores_adicionais)
select nome,cpf,cargo,setor,false,true,'{}'::jsonb,case when setor='administrativo' then array['fass']::text[] else '{}'::text[] end from seguros;
create function public.equipe_tem_setor(s text) returns boolean language sql stable set search_path='' as $$
select coalesce((public.eu_equipe()).admin or (public.eu_equipe()).setor=s or s=any((public.eu_equipe()).setores_adicionais),false)
$$;
revoke all on function public.equipe_tem_setor(text) from public,anon;
grant execute on function public.equipe_tem_setor(text) to authenticated;
alter policy demanda_ler on public.demandas_setoriais using (public.equipe_tem_setor(setor));
alter policy demanda_inserir on public.demandas_setoriais with check (public.equipe_tem_setor(setor));
alter policy demanda_editar on public.demandas_setoriais using (public.equipe_tem_setor(setor)) with check (public.equipe_tem_setor(setor));
create or replace function public.crm_pode_operar(f text) returns boolean language sql stable set search_path='' as $$
select coalesce((public.eu_equipe()).admin or case f
when 'deliberacoes' then public.equipe_tem_setor('presidencia')
when 'delegacoes' then public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('vice')
when 'patrimonio' then public.equipe_tem_setor('administrativo')
when 'protocolos' then public.equipe_tem_setor('administrativo') or public.equipe_tem_setor('secretaria')
when 'projetos_sociais' then public.equipe_tem_setor('eventos')
when 'acoes_mulheres' then public.equipe_tem_setor('mulheres')
when 'relatorio_juridico' then public.equipe_tem_setor('juridico')
when 'editorial' then public.equipe_tem_setor('comunicacao')
when 'fiscalizacao' then public.equipe_tem_setor('conselho_fiscal')
when 'fass_programas' then public.equipe_tem_setor('fass')
when 'consultas' then public.equipe_tem_setor('conselho_consultivo')
when 'regional' then public.equipe_tem_setor('regionais')
when 'sessoes_recursos' then public.equipe_tem_setor('conselho_recursos')
else false end,false)
$$;
