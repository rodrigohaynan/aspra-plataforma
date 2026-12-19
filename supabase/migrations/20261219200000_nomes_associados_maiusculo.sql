-- Nome completo dos associados sempre em MAIÚSCULAS (cadastro, filiação aprovada, importações).
create or replace function public.tg_nome_maiusculo() returns trigger language plpgsql set search_path='' as $$
begin
  new.nome := upper(regexp_replace(trim(new.nome), '\s+', ' ', 'g'));
  return new;
end $$;
revoke execute on function public.tg_nome_maiusculo() from public, anon, authenticated;
drop trigger if exists associado_nome_maiusculo on public.associados;
create trigger associado_nome_maiusculo before insert or update of nome on public.associados for each row execute function public.tg_nome_maiusculo();

update public.associados set nome = upper(regexp_replace(trim(nome), '\s+', ' ', 'g')) where nome <> upper(regexp_replace(trim(nome), '\s+', ' ', 'g'));
update public.tramites set associado_nome = upper(associado_nome) where associado_nome <> upper(associado_nome);
