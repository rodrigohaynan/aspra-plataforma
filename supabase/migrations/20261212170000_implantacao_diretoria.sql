-- Área "Em implantação" (Presidência, Vice, Secretaria; Comunicação só envia material para aprovação):
-- captação de associados (só contatos que autorizaram), convites de eventos, sorteios, aprovação de mídia e álbuns.
create table if not exists public.implantacao_itens (
  id uuid primary key default gen_random_uuid(),
  modulo text not null check (modulo in ('captacao','convites','sorteios','aprovacoes','albuns')),
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 60000),
  status text not null default 'ativo',
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists implantacao_itens_mod_idx on public.implantacao_itens (modulo, criado_em desc);

create or replace function public.implantacao_ve(m text) returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin)
    or (select (public.eu_equipe()).setor) in ('presidencia','vice','secretaria')
    or (m = 'aprovacoes' and (select (public.eu_equipe()).setor) = 'comunicacao'), false)
$$;
create or replace function public.implantacao_aprova() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('presidencia','secretaria'), false)
$$;
revoke execute on function public.implantacao_ve(text), public.implantacao_aprova() from public, anon;
grant execute on function public.implantacao_ve(text), public.implantacao_aprova() to authenticated;

-- só Presidência e Secretaria decidem aprovações de mídia
create or replace function public.tg_implantacao() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := (public.eu_equipe()).nome; new.criado_em := now();
    if new.modulo = 'aprovacoes' and not public.implantacao_aprova() then new.status := 'aguardando'; end if;
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em; new.atualizado_em := now();
    if new.modulo = 'aprovacoes' and new.status is distinct from old.status and not public.implantacao_aprova() then
      raise exception 'Somente a Presidência e a Secretaria aprovam material.';
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_implantacao() from public, anon, authenticated;
create trigger implantacao_regras before insert or update on public.implantacao_itens for each row execute function public.tg_implantacao();
create trigger auditoria after insert or update on public.implantacao_itens for each row execute function public.tg_auditoria();

alter table public.implantacao_itens enable row level security;
revoke all on public.implantacao_itens from public, anon, authenticated;
grant select, insert, update on public.implantacao_itens to authenticated;
create policy implantacao_ler on public.implantacao_itens for select to authenticated using ((select public.implantacao_ve(modulo)));
create policy implantacao_incluir on public.implantacao_itens for insert to authenticated with check ((select public.implantacao_ve(modulo)));
create policy implantacao_editar on public.implantacao_itens for update to authenticated using ((select public.implantacao_ve(modulo))) with check ((select public.implantacao_ve(modulo)));

-- fotos dos álbuns e materiais para aprovação (bucket público midia, pastas albuns/ e aprovacoes/)
create policy midia_implantacao on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] in ('albuns','aprovacoes') and (select public.implantacao_ve('aprovacoes')));
