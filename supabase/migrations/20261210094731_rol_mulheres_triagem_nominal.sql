create schema if not exists aspra_privado;
revoke all on schema aspra_privado from public,anon,authenticated;
create table aspra_privado.rol_mulheres_triagem (
 associado_id uuid primary key references public.associados(id) on delete cascade,
 classificacao text not null check(classificacao in ('provavel_mulher','revisar')),
 fonte text not null default 'Triagem nominal da relação de sócios',
 criado_em timestamptz not null default now()
);
alter table aspra_privado.rol_mulheres_triagem enable row level security;
revoke all on aspra_privado.rol_mulheres_triagem from public,anon,authenticated;
with base as (
 select a.id, split_part(translate(upper(trim(a.nome)),'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','AAAAAEEEEIIIIOOOOOUUUUC'),' ',1) prenome
 from public.associados a where a.genero is null and a.situacao not in ('desligado','falecido')
)
insert into aspra_privado.rol_mulheres_triagem(associado_id,classificacao)
select id,case when prenome in ('JACY','DYONE','ARIONE','ALAIR','VALDECI','THANYS','DIAMES') then 'revisar' else 'provavel_mulher' end from base
where prenome in ('ALESSANDRA','AMANDA','CARINA','CASSIA','DANIELLE','DANYANNE','EDILAINE','EDILANE','ELIANE','ELISSANDRA','ESTEFANIA','EVELYN','IDALINA','JACKELYNE','JESSICA','JULIANE','LIENE','LUCIENE','MAIKELY','MARCELLY','MARI','MARIA','MARINARA','MIRIAM','NARA','NATASHA','NATHALIA','NEIVA','NEYENNE','RENATA','ROXANE','SANDRA','SELMA','SINAYA','VILMA','VIVIANE','ZENILZA','JACY','DYONE','ARIONE','ALAIR','VALDECI','THANYS','DIAMES');
create function public.rol_mulheres_triagem() returns table(id uuid,nome text,nome_guerra text,graduacao text,corporacao text,unidade text,cidade text,situacao text,telefone text,email text,aniversario text,situacao_funcional text,classificacao text) language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce((select (public.eu_equipe()).admin or (public.eu_equipe()).setor='mulheres'),false) then raise exception 'Acesso negado'; end if;
 return query select a.id,a.nome,a.nome_guerra,a.graduacao,a.corporacao,a.unidade,a.cidade,a.situacao,a.telefone,a.email,to_char(a.nascimento,'DD/MM'),a.situacao_funcional,
 case when a.genero='mulher' then 'confirmada' else t.classificacao end
 from public.associados a left join aspra_privado.rol_mulheres_triagem t on t.associado_id=a.id
 where a.situacao not in ('desligado','falecido') and (a.genero='mulher' or (a.genero is null and t.classificacao in ('provavel_mulher','revisar')))
 order by a.nome;
end $$;
revoke all on function public.rol_mulheres_triagem() from public,anon,authenticated;
grant execute on function public.rol_mulheres_triagem() to authenticated;
