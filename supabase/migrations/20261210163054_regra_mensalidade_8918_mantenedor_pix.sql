alter table public.associados alter column mensalidade set default 89.18;
alter table public.associados alter column forma_pagamento set default 'econsig';
create function public.associado_regra_mensalidade() returns trigger language plpgsql set search_path='' as $$
begin
 if new.situacao in ('desligado','falecido') then return new; end if;
 if new.categoria_associativa='mantenedor' then
  new.mensalidade:=40.00; new.forma_pagamento:='pix';
 else
  new.mensalidade:=89.18;
  if new.forma_pagamento is null or new.forma_pagamento not in ('econsig','pix') then new.forma_pagamento:='econsig'; end if;
 end if;
 return new;
end $$;
revoke all on function public.associado_regra_mensalidade() from public,anon,authenticated;
create trigger associado_regra_mensalidade before insert or update of categoria_associativa,matricula,mensalidade,forma_pagamento,situacao on public.associados for each row execute function public.associado_regra_mensalidade();
update public.associados set mensalidade=case when categoria_associativa='mantenedor' then 40.00 else 89.18 end, forma_pagamento=case when categoria_associativa='mantenedor' or forma_pagamento='pix' then 'pix' else 'econsig' end, atualizado_em=now()
where situacao not in ('desligado','falecido') and (mensalidade is distinct from case when categoria_associativa='mantenedor' then 40.00 else 89.18 end or forma_pagamento is distinct from case when categoria_associativa='mantenedor' or forma_pagamento='pix' then 'pix' else 'econsig' end);
