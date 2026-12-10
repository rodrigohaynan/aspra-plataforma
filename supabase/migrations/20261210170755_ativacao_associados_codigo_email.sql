create table aspra_privado.ativacao_associado (
 id uuid primary key default gen_random_uuid(), cpf text not null,
 associado_id uuid references public.associados(id) on delete cascade,
 email text, codigo_hash text not null, criado_em timestamptz not null default now(),
 tentativas integer not null default 0, consumido boolean not null default false
);
alter table aspra_privado.ativacao_associado enable row level security;
revoke all on aspra_privado.ativacao_associado from public,anon,authenticated;
create index ativacao_cpf_data on aspra_privado.ativacao_associado(cpf,criado_em);
create index ativacao_data on aspra_privado.ativacao_associado(criado_em);
create function public.ativacao_solicitar(p_cpf text,p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.associados; k uuid;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Acesso negado'; end if;
 perform pg_advisory_xact_lock(72849155);
 delete from aspra_privado.ativacao_associado where criado_em<now()-interval '24 hours';
 if (select count(*) from aspra_privado.ativacao_associado where criado_em>now()-interval '10 minutes')>=100
 or (select count(*) from aspra_privado.ativacao_associado where cpf=p_cpf and criado_em>now()-interval '1 hour')>=3
 or exists(select 1 from aspra_privado.ativacao_associado where cpf=p_cpf and criado_em>now()-interval '1 minute') then return null; end if;
 if public.qds_cpf_valido(p_cpf) and (select count(*) from public.associados where cpf=p_cpf)=1 and not exists(select 1 from public.usuarios_equipe where cpf=p_cpf) and not exists(select 1 from auth.users where lower(email)=p_cpf||'@login.asprams.com.br') then
 select * into a from public.associados x where x.cpf=p_cpf and x.situacao='ativo' and x.auth_user_id is null and trim(x.email) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' and (select count(*) from public.associados b where lower(trim(b.email))=lower(trim(x.email)))=1;
 end if;
 update aspra_privado.ativacao_associado set consumido=true where cpf=p_cpf and not consumido;
 insert into aspra_privado.ativacao_associado(cpf,associado_id,email,codigo_hash) values(p_cpf,a.id,lower(trim(a.email)),p_hash) returning id into k;
 return jsonb_build_object('id',k,'email',case when a.id is not null then lower(trim(a.email)) end);
end $$;
create function public.ativacao_validar(p_cpf text,p_id uuid,p_hash text) returns jsonb language plpgsql security definer set search_path='' as $$
declare t aspra_privado.ativacao_associado;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Acesso negado'; end if;
 select * into t from aspra_privado.ativacao_associado where id=p_id and cpf=p_cpf for update;
 if not found or t.consumido or t.tentativas>=5 or t.criado_em<now()-interval '10 minutes' then return null; end if;
 update aspra_privado.ativacao_associado set tentativas=tentativas+1 where id=t.id;
 if t.codigo_hash is distinct from p_hash or t.associado_id is null then return null; end if;
 if not exists(select 1 from public.associados a where a.id=t.associado_id and a.cpf=p_cpf and a.situacao='ativo' and a.auth_user_id is null and lower(trim(a.email))=t.email and (select count(*) from public.associados b where lower(trim(b.email))=t.email)=1) or exists(select 1 from public.usuarios_equipe where cpf=p_cpf) then return null; end if;
 update aspra_privado.ativacao_associado set consumido=true where id=t.id;
 return jsonb_build_object('id',t.associado_id,'email',t.email);
end $$;
create function public.ativacao_vincular(p_cpf text,p_associado uuid,p_email text,p_auth uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
 if coalesce(auth.role(),'')<>'service_role' then raise exception 'Acesso negado'; end if;
 if not exists(select 1 from auth.users where id=p_auth and lower(email)=p_cpf||'@login.asprams.com.br') or exists(select 1 from public.usuarios_equipe where cpf=p_cpf or auth_user_id=p_auth) then return false; end if;
 update public.associados a set auth_user_id=p_auth,atualizado_em=now() where a.id=p_associado and a.cpf=p_cpf and a.situacao='ativo' and a.auth_user_id is null and lower(trim(a.email))=p_email and (select count(*) from public.associados b where lower(trim(b.email))=p_email)=1;
 get diagnostics n=row_count; return n=1;
end $$;
revoke all on function public.ativacao_solicitar(text,text),public.ativacao_validar(text,uuid,text),public.ativacao_vincular(text,uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.ativacao_solicitar(text,text),public.ativacao_validar(text,uuid,text),public.ativacao_vincular(text,uuid,text,uuid) to service_role;
