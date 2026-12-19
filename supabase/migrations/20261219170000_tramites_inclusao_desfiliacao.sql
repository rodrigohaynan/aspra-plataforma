-- Trâmite de inclusão e desfiliação de associados.
-- Inclusão: Secretaria inclui (sócio já ativo) → Presidente assina e Financeiro inclui no Econsig (em paralelo).
-- Desfiliação: Secretaria abre → Jurídico confere demandas → Presidente assina (sócio passa a desligado) → Financeiro exclui do Econsig.

create table if not exists public.tramites (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('inclusao','desfiliacao')),
  associado_id uuid not null references public.associados(id) on delete cascade,
  associado_nome text not null default '',
  etapa text not null default 'presidente' check (etapa in ('juridico','presidente','financeiro','concluido','cancelado')),
  dados jsonb not null default '{}'::jsonb check (jsonb_typeof(dados) = 'object' and octet_length(dados::text) <= 8000),
  juridico_parecer text check (juridico_parecer in ('sem_demandas','com_demandas')),
  juridico_obs text, juridico_por text, juridico_em timestamptz,
  presidente_por text, presidente_em timestamptz, presidente_obs text,
  financeiro_por text, financeiro_em timestamptz, financeiro_obs text,
  indicado_por text, bonificacao_valor numeric(10,2), bonificacao_paga_em timestamptz, bonificacao_por text,
  cancelado_por text, cancelado_em timestamptz, motivo_cancelamento text,
  criado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create index if not exists tramites_etapa_idx on public.tramites (etapa, criado_em desc);
create index if not exists tramites_associado_idx on public.tramites (associado_id);
create unique index if not exists tramites_um_aberto on public.tramites (associado_id, tipo) where etapa not in ('concluido','cancelado');

create or replace function public.ve_tramites() returns boolean language sql stable set search_path='' as $$
  select coalesce((select (public.eu_equipe()).admin) or public.pode_editar('associados')
    or public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('juridico') or public.equipe_tem_setor('financeiro')
    or public.equipe_tem_setor('secretaria'), false)
$$;
revoke execute on function public.ve_tramites() from public, anon;
grant execute on function public.ve_tramites() to authenticated;

create or replace function public.tg_tramites() returns trigger language plpgsql security definer set search_path='' as $$
declare
  eu public.usuarios_equipe := public.eu_equipe();
  adm boolean := coalesce(eu.admin, false);
  pres boolean := adm or public.equipe_tem_setor('presidencia');
  jur boolean := adm or public.equipe_tem_setor('juridico');
  fin boolean := adm or public.equipe_tem_setor('financeiro');
  sec boolean := adm or public.pode_editar('associados');
  a public.associados;
  ind text; bv numeric; bpe timestamptz;
begin
  if tg_op = 'INSERT' then
    if not sec then raise exception 'Somente a Secretaria abre inclusões e desfiliações.'; end if;
    select * into a from public.associados where id = new.associado_id;
    if a.id is null then raise exception 'Associado não encontrado.'; end if;
    new.associado_nome := a.nome;
    new.criado_por := eu.nome; new.criado_em := now();
    new.etapa := case when new.tipo = 'desfiliacao' then 'juridico' else 'presidente' end;
    new.juridico_parecer := null; new.juridico_por := null; new.juridico_em := null;
    new.presidente_por := null; new.presidente_em := null; new.financeiro_por := null; new.financeiro_em := null;
    new.cancelado_por := null; new.cancelado_em := null;
    return new;
  end if;

  -- campos que nunca mudam
  new.tipo := old.tipo; new.associado_id := old.associado_id; new.associado_nome := old.associado_nome;
  new.criado_por := old.criado_por; new.criado_em := old.criado_em; new.atualizado_em := now();
  if old.etapa in ('concluido','cancelado') then
    -- encerrado: só a indicação e a bonificação podem mudar
    ind := new.indicado_por; bv := new.bonificacao_valor; bpe := new.bonificacao_paga_em;
    new := old;
    new.indicado_por := ind; new.bonificacao_valor := bv; new.bonificacao_paga_em := bpe; new.atualizado_em := now();
    return new;
  end if;

  -- cancelar: Secretaria (antes da assinatura do Presidente) ou admin
  if new.etapa = 'cancelado' then
    if not (adm or (sec and old.presidente_em is null)) then raise exception 'Somente a Secretaria cancela, antes da assinatura do Presidente.'; end if;
    if coalesce(trim(new.motivo_cancelamento),'') = '' then raise exception 'Informe o motivo do cancelamento.'; end if;
    new.cancelado_por := eu.nome; new.cancelado_em := now();
    return new;
  end if;

  -- Jurídico (só desfiliação, na etapa jurídico)
  if new.juridico_parecer is distinct from old.juridico_parecer then
    if not jur or old.tipo <> 'desfiliacao' or old.etapa <> 'juridico' then raise exception 'A conferência jurídica é feita pela Diretoria Jurídica, na etapa do Jurídico.'; end if;
    if new.juridico_parecer = 'com_demandas' and coalesce(trim(new.juridico_obs),'') = '' then raise exception 'Descreva as demandas em andamento.'; end if;
    new.juridico_por := eu.nome; new.juridico_em := now(); new.etapa := 'presidente';
  else
    new.juridico_por := old.juridico_por; new.juridico_em := old.juridico_em; new.juridico_obs := old.juridico_obs;
  end if;

  -- Presidente assina
  if new.presidente_em is distinct from old.presidente_em then
    if not pres or old.presidente_em is not null or (old.tipo = 'desfiliacao' and old.juridico_em is null) then
      raise exception 'A assinatura é do Presidente, depois das etapas anteriores.';
    end if;
    new.presidente_por := eu.nome; new.presidente_em := now();
    if old.tipo = 'desfiliacao' then
      update public.associados set situacao = 'desligado',
        desfiliado_em = coalesce(nullif(new.dados->>'data','')::date, current_date),
        motivo_desfiliacao = new.dados->>'motivo',
        ficha_desfiliacao = coalesce(nullif(new.dados->>'ficha',''), ficha_desfiliacao),
        atualizado_em = now()
      where id = old.associado_id;
      new.etapa := 'financeiro';
    end if;
  else
    new.presidente_por := old.presidente_por; new.presidente_em := old.presidente_em;
  end if;

  -- Financeiro: inclusão/exclusão no Econsig
  if new.financeiro_em is distinct from old.financeiro_em then
    if not fin or old.financeiro_em is not null or (old.tipo = 'desfiliacao' and old.presidente_em is null) then
      raise exception 'O Financeiro registra o Econsig (na desfiliação, depois da assinatura do Presidente).';
    end if;
    new.financeiro_por := eu.nome; new.financeiro_em := now();
  else
    new.financeiro_por := old.financeiro_por; new.financeiro_em := old.financeiro_em;
  end if;

  -- etapa resultante
  new.etapa := case
    when new.presidente_em is not null and new.financeiro_em is not null then 'concluido'
    when old.tipo = 'desfiliacao' and new.juridico_em is null then 'juridico'
    when new.presidente_em is null then 'presidente'
    else 'financeiro' end;
  return new;
end $$;
revoke execute on function public.tg_tramites() from public, anon, authenticated;
drop trigger if exists tramites_regras on public.tramites;
create trigger tramites_regras before insert or update on public.tramites for each row execute function public.tg_tramites();
drop trigger if exists auditoria on public.tramites;
create trigger auditoria after insert or update on public.tramites for each row execute function public.tg_auditoria();

alter table public.tramites enable row level security;
revoke all on public.tramites from public, anon, authenticated;
grant select, insert, update on public.tramites to authenticated;
drop policy if exists tramites_ler on public.tramites;
create policy tramites_ler on public.tramites for select to authenticated using ((select public.ve_tramites()));
drop policy if exists tramites_abrir on public.tramites;
create policy tramites_abrir on public.tramites for insert to authenticated with check ((select public.ve_tramites()));
drop policy if exists tramites_andar on public.tramites;
create policy tramites_andar on public.tramites for update to authenticated using ((select public.ve_tramites())) with check ((select public.ve_tramites()));

-- Fichas também em imagem (foto da ficha em papel)
drop policy if exists doc_fichas_enviar on storage.objects;
create policy doc_fichas_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = 'fichas' and public.pode_editar('associados'));
