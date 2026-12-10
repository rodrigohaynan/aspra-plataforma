alter table public.associados add column categoria_associativa text check (categoria_associativa in ('mantenedor'));
create function public.associado_normalizar_mantenedor() returns trigger language plpgsql set search_path='' as $$
begin
 if public.qds_normalizar_nome(coalesce(new.matricula,'')) in ('MANTENEDOR','SOCIO MANTENEDOR') then
  new.categoria_associativa:='mantenedor';
  new.matricula:=null;
 end if;
 return new;
end $$;
revoke all on function public.associado_normalizar_mantenedor() from public,anon,authenticated;
create trigger associado_normalizar_mantenedor before insert or update of matricula on public.associados for each row execute function public.associado_normalizar_mantenedor();
update public.associados set categoria_associativa='mantenedor',matricula=null,atualizado_em=now()
where public.qds_normalizar_nome(coalesce(matricula,'')) in ('MANTENEDOR','SOCIO MANTENEDOR');
