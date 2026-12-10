create table public.colaboradoras (
 id uuid primary key default gen_random_uuid(), nome text not null check(length(trim(nome)) between 1 and 180), cargo text not null check(length(trim(cargo)) between 1 and 100),
 telefone text, email text, cidade text, aniversario text check(aniversario is null or aniversario ~ '^[0-9]{2}/[0-9]{2}$'), ativo boolean not null default true,
 associado_id uuid unique references public.associados(id) on delete set null, criado_em timestamptz not null default now()
);
alter table public.colaboradoras enable row level security;
revoke all on public.colaboradoras from public,anon,authenticated;
grant select,insert,update on public.colaboradoras to authenticated;
create policy colaboradoras_ler on public.colaboradoras for select to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='mulheres');
create policy colaboradoras_incluir on public.colaboradoras for insert to authenticated with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='mulheres');
create policy colaboradoras_editar on public.colaboradoras for update to authenticated using ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='mulheres') with check ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor)='mulheres');
create trigger auditoria after insert or update on public.colaboradoras for each row execute function public.tg_auditoria();
create function public.rol_mulheres_contatos() returns table(id uuid,nome text,nome_guerra text,graduacao text,corporacao text,unidade text,cidade text,situacao text,telefone text,email text,aniversario text,situacao_funcional text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((select (public.eu_equipe()).admin or (public.eu_equipe()).setor='mulheres'),false) then raise exception 'Acesso negado'; end if;
 return query select a.id,a.nome,a.nome_guerra,a.graduacao,a.corporacao,a.unidade,a.cidade,a.situacao,a.telefone,a.email,to_char(a.nascimento,'DD/MM'),a.situacao_funcional from public.associados a where a.genero='mulher' and a.situacao not in ('desligado','falecido') order by a.nome;
end $$;
revoke all on function public.rol_mulheres_contatos() from public,anon,authenticated;
grant execute on function public.rol_mulheres_contatos() to authenticated;
create function public.importar_genero_associados(registros jsonb, confirmar boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare n_total int; n_validos int; n_encontrados int; n_atualizaveis int; n_atualizados int:=0;
begin
 if auth.uid() is null or not coalesce((public.eu_equipe()).admin,false) then raise exception 'Acesso negado'; end if;
 if jsonb_typeof(registros)<>'array' or jsonb_array_length(registros)>5000 then raise exception 'Envie até 5000 registros'; end if;
 n_total:=jsonb_array_length(registros);
 with dados as (select x.cpf,x.genero from jsonb_to_recordset(registros) as x(cpf text,genero text) where x.cpf ~ '^[0-9]{11}$' and x.genero in ('mulher','homem','outro')),
 unicos as (select cpf,min(genero) genero from dados group by cpf having count(distinct genero)=1),
 matches as (select a.id,a.genero,u.genero novo from unicos u join public.associados a on a.cpf=u.cpf where (select count(*) from public.associados z where z.cpf=u.cpf)=1)
 select (select count(*) from unicos),count(*),count(*) filter(where matches.genero is null) into n_validos,n_encontrados,n_atualizaveis from matches;
 if confirmar then
 with dados as (select x.cpf,x.genero from jsonb_to_recordset(registros) as x(cpf text,genero text) where x.cpf ~ '^[0-9]{11}$' and x.genero in ('mulher','homem','outro')),
 unicos as (select cpf,min(genero) genero from dados group by cpf having count(distinct genero)=1)
 update public.associados a set genero=u.genero,atualizado_em=now() from unicos u where a.cpf=u.cpf and a.genero is null and (select count(*) from public.associados z where z.cpf=u.cpf)=1;
 get diagnostics n_atualizados=row_count;
 end if;
 return jsonb_build_object('linhas',n_total,'cpfs_validos_sem_conflito',n_validos,'encontrados',n_encontrados,'a_atualizar',n_atualizaveis,'atualizados',n_atualizados);
end $$;
revoke all on function public.importar_genero_associados(jsonb,boolean) from public,anon,authenticated;
grant execute on function public.importar_genero_associados(jsonb,boolean) to authenticated;
