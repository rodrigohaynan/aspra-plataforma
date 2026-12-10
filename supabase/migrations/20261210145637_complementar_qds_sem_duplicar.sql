create or replace function public.qds_normalizar_nome(v text) returns text language sql immutable strict set search_path='' as $$select trim(regexp_replace(translate(upper(v),'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','AAAAAEEEEIIIIOOOOOUUUUC'),'[^A-Z0-9]+',' ','g'))$$;
create or replace function public.qds_normalizar_matricula(v text) returns text language sql immutable set search_path='' as $$select case when trim(coalesce(v,'')) ~ '^[0-9 .-]+$' then nullif(ltrim(regexp_replace(v,'[^0-9]','','g'),'0'),'') else nullif(upper(trim(coalesce(v,''))),'') end$$;
create or replace function public.qds_cpf_valido(v text) returns boolean language plpgsql immutable set search_path='' as $$
declare n int; i int; j int; s int; dig int;
begin
 if v is null or v !~ '^[0-9]{11}$' or v=repeat(left(v,1),11) then return false; end if;
 for n in 9..10 loop
 s:=0;
 for i in 1..n loop s:=s+substring(v,i,1)::int*(n+2-i); end loop;
 dig:=(s*10)%11; if dig=10 then dig:=0; end if;
 if dig<>substring(v,n+1,1)::int then return false; end if;
 end loop;
 return true;
end $$;
create or replace function public.complementar_qds_aspra(registros jsonb, confirmar boolean default false) returns jsonb language plpgsql security invoker set search_path='' as $$
declare resultado jsonb;
begin
 if auth.uid() is null or not coalesce((public.eu_equipe()).admin,false) then raise exception 'Acesso exclusivo do administrador.'; end if;
 if registros is null or jsonb_typeof(registros)<>'array' or jsonb_array_length(registros)>2000 then raise exception 'Relação inválida; limite de 2000 linhas.'; end if;
 if confirmar then lock table public.associados in share row exclusive mode; end if;
 with fonte as (
 select ord::int linha, trim(x->>'nome') nome, public.qds_normalizar_nome(x->>'nome') nn,public.qds_normalizar_matricula(x->>'matricula') mm,
 nullif(trim(x->>'matricula'),'') matricula,
 case when public.qds_cpf_valido(x->>'cpf') then x->>'cpf' end cpf,
 case when x->>'genero' in ('mulher','homem','outro') then x->>'genero' end genero,
 nullif(trim(x->>'nome_guerra'),'') nome_guerra,
 case when x->>'nascimento' ~ '^\d{4}-\d{2}-\d{2}$' then (x->>'nascimento')::date end nascimento,
 case when x->>'filiado_em' ~ '^\d{4}-\d{2}-\d{2}$' then (x->>'filiado_em')::date end filiado_em,
 nullif(trim(x->>'telefone'),'') telefone,nullif(trim(x->>'email'),'') email,nullif(trim(x->>'cidade'),'') cidade,nullif(trim(x->>'endereco'),'') endereco,
 case when x->>'situacao_funcional' in ('ativa','reserva','reformado','pensionista') then x->>'situacao_funcional' end situacao_funcional
 from jsonb_array_elements(registros) with ordinality as r(x,ord)
 ), base as (
 select a.*,public.qds_normalizar_nome(a.nome) nn,public.qds_normalizar_matricula(a.matricula) mm from public.associados a
 ), analisados as (
 select f.*,b.id,b.situacao,b.cpf cpf_atual,b.genero genero_atual,
 case when f.nn is null or f.nn='' then 'Nome ausente'
 when (select count(*) from fonte z where z.nn=f.nn)>1 then 'Nome repetido na planilha'
 when (select count(*) from base z where z.nn=f.nn)>1 then 'Nome repetido no cadastro'
 when b.id is null then 'Não localizado'
 when b.situacao in ('desligado','falecido') then 'Cadastro desligado/falecido'
 when f.mm is not null and b.mm is not null and f.mm<>b.mm then 'Matrícula divergente'
 when f.cpf is not null and nullif(trim(b.cpf),'') is not null and regexp_replace(b.cpf,'[^0-9]','','g')<>f.cpf then 'CPF divergente'
 when f.cpf is not null and (select count(*) from fonte z where z.cpf=f.cpf)>1 then 'CPF repetido na planilha'
 when f.cpf is not null and exists(select 1 from base z where z.id<>b.id and regexp_replace(z.cpf,'[^0-9]','','g')=f.cpf) then 'CPF pertence a outro cadastro'
 when f.cpf is not null and exists(select 1 from public.usuarios_equipe u where regexp_replace(u.cpf,'[^0-9]','','g')=f.cpf and public.qds_normalizar_nome(u.nome)<>f.nn) then 'CPF vinculado a outra pessoa da equipe'
 else 'Correspondência segura' end status,
 (nullif(trim(b.cpf),'') is null and f.cpf is not null) cpf_novo,
 (b.genero is null and f.genero is not null) genero_novo
 from fonte f left join base b on b.nn=f.nn and (select count(*) from base z where z.nn=f.nn)=1
 ), prontos as (
 select a.* from analisados a where a.status='Correspondência segura'
 ), atualizados as (
 update public.associados b set
 cpf=coalesce(nullif(trim(b.cpf),''),p.cpf,b.cpf),
 matricula=coalesce(nullif(trim(b.matricula),''),p.matricula,b.matricula),
 genero=coalesce(b.genero,p.genero),
 nome_guerra=coalesce(nullif(trim(b.nome_guerra),''),p.nome_guerra,b.nome_guerra),
 nascimento=coalesce(b.nascimento,case when p.nascimento between date '1900-01-01' and current_date then p.nascimento end),
 filiado_em=coalesce(b.filiado_em,case when p.filiado_em between date '1996-05-08' and current_date then p.filiado_em end),
 telefone=coalesce(nullif(trim(b.telefone),''),p.telefone,b.telefone),
 email=coalesce(nullif(trim(b.email),''),p.email,b.email),
 cidade=coalesce(nullif(trim(b.cidade),''),p.cidade,b.cidade),
 endereco=coalesce(nullif(trim(b.endereco),''),p.endereco,b.endereco),
 situacao_funcional=coalesce(nullif(trim(b.situacao_funcional),''),p.situacao_funcional,b.situacao_funcional),
 atualizado_em=now()
 from prontos p where confirmar and b.id=p.id
 and (p.cpf_novo or p.genero_novo or (nullif(trim(b.matricula),'') is null and p.matricula is not null) or (nullif(trim(b.nome_guerra),'') is null and p.nome_guerra is not null) or (b.nascimento is null and p.nascimento between date '1900-01-01' and current_date) or (b.filiado_em is null and p.filiado_em between date '1996-05-08' and current_date) or (nullif(trim(b.telefone),'') is null and p.telefone is not null) or (nullif(trim(b.email),'') is null and p.email is not null) or (nullif(trim(b.cidade),'') is null and p.cidade is not null) or (nullif(trim(b.endereco),'') is null and p.endereco is not null) or (nullif(trim(b.situacao_funcional),'') is null and p.situacao_funcional is not null))
 returning b.id
 )
 select jsonb_build_object('linhas',(select count(*) from fonte),'seguros',(select count(*) from prontos),'cpfs_a_preencher',(select count(*) from prontos where cpf_novo),'generos_a_preencher',(select count(*) from prontos where genero_novo),'atualizados',(select count(*) from atualizados),'pendencias',coalesce((select jsonb_agg(jsonb_build_object('nome',a.nome,'motivo',a.status) order by a.nome) from analisados a where a.status<>'Correspondência segura'),'[]'::jsonb),'divergencias_genero',coalesce((select jsonb_agg(jsonb_build_object('nome',a.nome,'motivo','Sexo da planilha diverge do gênero cadastrado; mantido cadastro') order by a.nome) from prontos a where a.genero is not null and a.genero_atual is not null and a.genero<>a.genero_atual),'[]'::jsonb))
 into resultado;
 return resultado;
end $$;
revoke all on function public.complementar_qds_aspra(jsonb,boolean) from public,anon,authenticated;
grant execute on function public.complementar_qds_aspra(jsonb,boolean) to authenticated;
