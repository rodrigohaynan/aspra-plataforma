-- Recomendações de segurança do Supabase: search_path fixo e funções internas fora da API.
alter function public.e_equipe() set search_path = public;
alter function public.pode_ver(text) set search_path = public;
alter function public.pode_editar(text) set search_path = public;
alter function public.tg_cpf_vazio() set search_path = public;

revoke execute on function public.tg_auditoria(), public.tg_oficio_numero(), public.tg_vincular_cadastro(),
  public.tg_vincular_login(), public.tg_cpf_vazio() from public, anon, authenticated;
revoke execute on function public.eu_equipe(), public.nivel_modulo(text), public.minha_conta(),
  public.pode_ver(text), public.pode_editar(text), public.e_equipe(), public.atualizar_minha_foto(text) from public, anon;
grant execute on function public.eu_equipe(), public.nivel_modulo(text), public.minha_conta(),
  public.pode_ver(text), public.pode_editar(text), public.e_equipe(), public.atualizar_minha_foto(text) to authenticated;
grant execute on function public.validar_carteirinha(text) to anon, authenticated;
