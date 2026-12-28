-- Diretoria de Mulheres: preencher o sexo que falta no cadastro, informado pela pessoa ou pela ficha (nunca pelo nome).
create or replace function public.associados_sem_genero()
returns table(id uuid, nome text, graduacao text, corporacao text, unidade text, telefone text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce((public.eu_equipe()).admin or (public.eu_equipe()).setor = 'mulheres', false) then raise exception 'Acesso negado'; end if;
  return query select a.id, a.nome, a.graduacao, a.corporacao, a.unidade, a.telefone
    from public.associados a where a.genero is null and a.situacao not in ('desligado', 'falecido') order by a.nome;
end $$;
revoke all on function public.associados_sem_genero() from public, anon, authenticated;
grant execute on function public.associados_sem_genero() to authenticated;

-- Só preenche o que está vazio; correção continua com quem edita Associados. A auditoria da tabela registra quem fez.
create or replace function public.informar_genero_associado(p_associado uuid, p_genero text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce((public.eu_equipe()).admin or (public.eu_equipe()).setor = 'mulheres', false) then raise exception 'Acesso negado'; end if;
  if p_genero is null or p_genero not in ('mulher', 'homem', 'outro') then raise exception 'Opção inválida'; end if;
  update public.associados a set genero = p_genero, atualizado_em = now() where a.id = p_associado and a.genero is null;
  if not found then raise exception 'Este cadastro já tem o sexo informado'; end if;
end $$;
revoke all on function public.informar_genero_associado(uuid, text) from public, anon, authenticated;
grant execute on function public.informar_genero_associado(uuid, text) to authenticated;
