create function public.gerenciar_meus_dependentes(p_associado uuid,p_esperados jsonb,p_operacao text,p_indice integer,p_dependente jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_atual jsonb; v_novo jsonb; v_item jsonb; v_nome text; v_parentesco text; v_nascimento text;
begin
 if v_uid is null then raise exception 'Faça login para continuar.'; end if;
 select coalesce(a.dependentes,'[]'::jsonb) into v_atual from public.associados a
 where a.id=p_associado and a.situacao not in ('desligado','falecido')
 and (a.auth_user_id=v_uid or (a.auth_user_id is null and a.cpf ~ '^[0-9]{11}$'
 and exists(select 1 from public.usuarios_equipe u where u.auth_user_id=v_uid and u.ativo and u.cpf=a.cpf)
 and (select count(*) from public.associados b where b.cpf=a.cpf)=1)) for update;
 if not found then raise exception 'Cadastro próprio de associado não encontrado.'; end if;
 if jsonb_typeof(v_atual)<>'array' or v_atual is distinct from p_esperados then raise exception 'A relação de dependentes mudou. Atualize a página.'; end if;
 if p_operacao is null or p_operacao not in ('inserir','editar','excluir') then raise exception 'Operação inválida.'; end if;
 if p_operacao<>'inserir' and (p_indice is null or p_indice<0 or p_indice>=jsonb_array_length(v_atual)) then raise exception 'Dependente não encontrado.'; end if;
 if p_operacao='excluir' then v_novo:=v_atual-p_indice;
 else
 if p_dependente is null or jsonb_typeof(p_dependente)<>'object' then raise exception 'Informe os dados do dependente.'; end if;
 v_nome:=trim(coalesce(p_dependente->>'nome','')); v_parentesco:=trim(coalesce(p_dependente->>'parentesco','')); v_nascimento:=nullif(trim(coalesce(p_dependente->>'nascimento','')),'');
 if char_length(v_nome) not between 2 and 180 or char_length(v_parentesco) not between 1 and 80 then raise exception 'Confira nome e parentesco.'; end if;
 if v_nascimento is not null then
 if v_nascimento !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or v_nascimento::date not between date '1900-01-01' and (now() at time zone 'America/Campo_Grande')::date then raise exception 'Data de nascimento inválida.'; end if;
 end if;
 v_item:=case when p_operacao='editar' then (v_atual->p_indice)-'nascimento' else '{}'::jsonb end;
 v_item:=v_item||jsonb_build_object('nome',v_nome,'parentesco',v_parentesco)||case when v_nascimento is null then '{}'::jsonb else jsonb_build_object('nascimento',v_nascimento) end;
 if p_operacao='inserir' then
 if jsonb_array_length(v_atual)>=50 then raise exception 'Limite de dependentes. Contate a secretaria.'; end if;
 v_novo:=v_atual||jsonb_build_array(v_item);
 else v_novo:=jsonb_set(v_atual,array[p_indice::text],v_item,false); end if;
 end if;
 update public.associados set dependentes=v_novo,atualizado_em=now() where id=p_associado;
 return v_novo;
end $$;
revoke all on function public.gerenciar_meus_dependentes(uuid,jsonb,text,integer,jsonb) from public,anon,authenticated;
grant execute on function public.gerenciar_meus_dependentes(uuid,jsonb,text,integer,jsonb) to authenticated;
