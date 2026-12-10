create function public.importar_genero_por_identificador(registros jsonb, chave text, confirmar boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare n_total int; n_validos int; n_encontrados int; n_atualizaveis int; n_atualizados int:=0;
begin
 if auth.uid() is null or not coalesce((public.eu_equipe()).admin,false) then raise exception 'Acesso negado'; end if;
 if chave is null or chave not in ('cpf','matricula') then raise exception 'Identificador inválido'; end if;
 if registros is null or jsonb_typeof(registros)<>'array' or jsonb_array_length(registros)>5000 then raise exception 'Envie até 5000 registros'; end if;
 n_total:=jsonb_array_length(registros);
 with dados as (select trim(x.identificador) ident,x.genero from jsonb_to_recordset(registros) as x(identificador text,genero text) where x.genero in ('mulher','homem','outro') and ((chave='cpf' and x.identificador ~ '^[0-9]{11}$') or (chave='matricula' and length(trim(x.identificador)) between 1 and 40))),
 unicos as (select ident,min(genero) genero from dados group by ident having count(distinct genero)=1),
 base as (select a.id,a.genero,case when chave='cpf' then a.cpf else trim(a.matricula) end ident from public.associados a),
 matches as (select b.id,b.genero,u.genero novo from unicos u join base b on b.ident=u.ident where (select count(*) from base z where z.ident=u.ident)=1)
 select (select count(*) from unicos),count(*),count(*) filter(where matches.genero is null) into n_validos,n_encontrados,n_atualizaveis from matches;
 if confirmar then
 with dados as (select trim(x.identificador) ident,x.genero from jsonb_to_recordset(registros) as x(identificador text,genero text) where x.genero in ('mulher','homem','outro') and ((chave='cpf' and x.identificador ~ '^[0-9]{11}$') or (chave='matricula' and length(trim(x.identificador)) between 1 and 40))),
 unicos as (select ident,min(genero) genero from dados group by ident having count(distinct genero)=1),
 base as (select a.id,case when chave='cpf' then a.cpf else trim(a.matricula) end ident from public.associados a),
 matches as (select b.id,u.genero from unicos u join base b on b.ident=u.ident where (select count(*) from base z where z.ident=u.ident)=1)
 update public.associados a set genero=m.genero,atualizado_em=now() from matches m where a.id=m.id and a.genero is null;
 get diagnostics n_atualizados=row_count;
 end if;
 return jsonb_build_object('linhas',n_total,'cpfs_validos_sem_conflito',n_validos,'encontrados',n_encontrados,'a_atualizar',n_atualizaveis,'atualizados',n_atualizados);
end $$;
revoke all on function public.importar_genero_por_identificador(jsonb,text,boolean) from public,anon,authenticated;
grant execute on function public.importar_genero_por_identificador(jsonb,text,boolean) to authenticated;
