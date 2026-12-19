-- Ofício: cargo de quem assina e tratamento (masculino/feminino) do destinatário.
alter table public.oficios
  add column if not exists cargo_assinante text,
  add column if not exists tratamento text not null default 'auto' check (tratamento in ('auto','m','f','manter'));

-- Diretório da equipe passa a trazer o cargo (para preencher a assinatura).
drop function if exists public.diretorio_agenda();
create function public.diretorio_agenda() returns table(id uuid, nome text, setor text, cargo text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or (public.eu_equipe()).id is null then raise exception 'Acesso negado'; end if;
 return query select u.id, u.nome, u.setor, u.cargo from public.usuarios_equipe u where u.ativo and u.auth_user_id is not null order by u.nome;
end $$;
revoke all on function public.diretorio_agenda() from public, anon, authenticated;
grant execute on function public.diretorio_agenda() to authenticated;
