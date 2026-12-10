create function public.atualizar_meus_dados(p_associado uuid,p_dados jsonb,p_anteriores jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); a public.associados; v_atual jsonb; v_novo jsonb; k text; v text; v_data date;
begin
 if v_uid is null then raise exception 'Faça login para continuar.'; end if;
 if p_dados is null or jsonb_typeof(p_dados)<>'object' or p_anteriores is null or jsonb_typeof(p_anteriores)<>'object' or p_dados='{}'::jsonb or pg_column_size(p_dados)>6000 then raise exception 'Dados inválidos.'; end if;
 select * into a from public.associados x where x.id=p_associado and x.situacao not in ('desligado','falecido')
 and (x.auth_user_id=v_uid or (x.auth_user_id is null and x.cpf ~ '^[0-9]{11}$' and exists(select 1 from public.usuarios_equipe u where u.auth_user_id=v_uid and u.ativo and u.cpf=x.cpf) and (select count(*) from public.associados b where b.cpf=x.cpf)=1)) for update;
 if not found then raise exception 'Cadastro próprio de associado não encontrado.'; end if;
 v_atual:=jsonb_build_object('nome_guerra',a.nome_guerra,'nascimento',a.nascimento,'telefone',a.telefone,'email',a.email,'cidade',a.cidade,'endereco',a.endereco);
 v_novo:=v_atual;
 for k in select jsonb_object_keys(p_dados) loop
  if k not in ('nome_guerra','nascimento','telefone','email','cidade','endereco') then raise exception 'Este campo depende de conferência pela secretaria.'; end if;
  if not (p_anteriores ? k) or (p_anteriores->k) is distinct from (v_atual->k) then raise exception 'O cadastro foi atualizado. Feche e abra novamente a edição.'; end if;
  if jsonb_typeof(p_dados->k) not in ('string','null') then raise exception 'Formato inválido.'; end if;
  v:=nullif(trim(p_dados->>k),'');
  if v is not null then
   if k='nome_guerra' and char_length(v)>80 then raise exception 'Nome de guerra muito longo.';
   elsif k='cidade' and char_length(v)>120 then raise exception 'Cidade muito longa.';
   elsif k='endereco' and char_length(v)>500 then raise exception 'Endereço muito longo.';
   elsif k='email' and (char_length(v)>254 or v !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'Informe um e-mail válido.';
   elsif k='telefone' then
    v:=public.normalizar_celular_associado(v);
    if v !~ '^[1-9][0-9]9[0-9]{8}$' then raise exception 'Informe um celular válido com DDD.'; end if;
   elsif k='nascimento' then
    if v !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Data de nascimento inválida.'; end if;
    v_data:=v::date;
    if v_data not between date '1900-01-01' and (now() at time zone 'America/Campo_Grande')::date then raise exception 'Data de nascimento inválida.'; end if;
   end if;
  end if;
  v_novo:=jsonb_set(v_novo,array[k],coalesce(to_jsonb(v),'null'::jsonb));
 end loop;
 update public.associados set nome_guerra=v_novo->>'nome_guerra',nascimento=(v_novo->>'nascimento')::date,telefone=v_novo->>'telefone',email=v_novo->>'email',cidade=v_novo->>'cidade',endereco=v_novo->>'endereco',atualizado_em=now() where id=a.id;
 return v_novo;
end $$;
revoke all on function public.atualizar_meus_dados(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.atualizar_meus_dados(uuid,jsonb,jsonb) to authenticated;
