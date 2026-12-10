create function public.normalizar_celular_associado(v text) returns text language plpgsql immutable set search_path='' as $$
declare d text:=regexp_replace(coalesce(v,''),'[^0-9]','','g');
begin
 if d='' then return v; end if;
 if length(d) in (12,13) and left(d,2)='55' then d:=substring(d,3); end if;
 if length(d)=8 then return '679'||d;
 elsif length(d)=9 and left(d,1)='9' then return '67'||d;
 elsif length(d)=10 and left(d,1)<>'0' then return left(d,2)||'9'||substring(d,3);
 elsif length(d)=11 then return d;
 else return v;
 end if;
end $$;
create function public.associado_normalizar_telefone() returns trigger language plpgsql set search_path='' as $$
begin new.telefone:=public.normalizar_celular_associado(new.telefone); return new; end $$;
revoke all on function public.associado_normalizar_telefone() from public,anon,authenticated;
create trigger associado_normalizar_telefone before insert or update of telefone on public.associados for each row execute function public.associado_normalizar_telefone();
update public.associados set telefone=public.normalizar_celular_associado(telefone),atualizado_em=now() where telefone is distinct from public.normalizar_celular_associado(telefone);
