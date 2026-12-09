-- =====================================================================
-- Cartão de sócio virtual: foto do associado e QR Code de verificação.
-- Rode depois da 0001. O QR Code usa um código aleatório (não o número
-- do sócio), para ninguém conseguir "adivinhar" cartões de outras pessoas.
-- =====================================================================

alter table public.associados
  add column if not exists token_carteirinha uuid not null default gen_random_uuid();
create unique index if not exists associados_token_unico on public.associados (token_carteirinha);

-- A antiga validação por número deixa de existir.
drop function if exists public.validar_carteirinha(text);

-- Verificação pública (parceiro lê o QR Code). Devolve só o necessário para conferir
-- a pessoa e se ela está ATIVA agora. Nada de CPF, telefone ou data de nascimento.
create or replace function public.validar_carteirinha(codigo text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.associados; t uuid;
begin
  begin
    t := codigo::uuid;
  exception when others then
    return null;
  end;
  select * into a from public.associados where token_carteirinha = t;
  if a.id is null then return null; end if;
  return jsonb_build_object(
    'nome', a.nome,
    'nome_guerra', a.nome_guerra,
    'graduacao', a.graduacao,
    'corporacao', a.corporacao,
    'unidade', a.unidade,
    'numero_carteirinha', a.numero_carteirinha,
    'foto', a.foto,
    'ativo', a.situacao = 'ativo',
    'consultado_em', now()
  );
end $$;
grant execute on function public.validar_carteirinha(text) to anon, authenticated;

-- O associado troca só a própria foto (não consegue mudar situação ou outros dados).
create or replace function public.atualizar_minha_foto(foto text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if foto is null or foto !~ '^data:image/(jpeg|png|webp);base64,' then
    raise exception 'Envie uma imagem JPG ou PNG.';
  end if;
  if length(foto) > 600000 then
    raise exception 'A foto está grande demais.';
  end if;
  update public.associados set foto = atualizar_minha_foto.foto, atualizado_em = now()
   where auth_user_id = auth.uid();
  if not found then raise exception 'Cadastro de associado não encontrado para este login.'; end if;
end $$;
revoke all on function public.atualizar_minha_foto(text) from public, anon;
grant execute on function public.atualizar_minha_foto(text) to authenticated;
