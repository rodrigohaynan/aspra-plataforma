-- Liga automaticamente um login CPF@login.asprams.com.br (confirmado) ao cadastro
-- da equipe e/ou do associado com o mesmo CPF, nos dois sentidos.
create or replace function public.tg_vincular_login() returns trigger
language plpgsql security definer set search_path = public as $$
declare d text;
begin
  if new.email like '%@login.asprams.com.br' and new.email_confirmed_at is not null then
    d := split_part(new.email, '@', 1);
    update public.usuarios_equipe set auth_user_id = new.id where cpf = d and auth_user_id is null;
    update public.associados set auth_user_id = new.id where cpf = d and auth_user_id is null;
  end if;
  return new;
end $$;
drop trigger if exists vincular_login on auth.users;
create trigger vincular_login after insert or update of email_confirmed_at on auth.users
  for each row execute function public.tg_vincular_login();

create or replace function public.tg_vincular_cadastro() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.auth_user_id is null and new.cpf is not null then
    select id into new.auth_user_id from auth.users
     where email = new.cpf || '@login.asprams.com.br' and email_confirmed_at is not null;
  end if;
  return new;
end $$;
drop trigger if exists vincular_cadastro on public.usuarios_equipe;
create trigger vincular_cadastro before insert or update of cpf on public.usuarios_equipe for each row execute function public.tg_vincular_cadastro();
drop trigger if exists vincular_cadastro on public.associados;
create trigger vincular_cadastro before insert or update of cpf on public.associados for each row execute function public.tg_vincular_cadastro();
