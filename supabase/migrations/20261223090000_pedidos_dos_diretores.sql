-- Pedidos dos diretores: despesa e reembolso ao Financeiro, sugestões à Comunicação
-- e cautela de materiais ortopédicos do FASS. Aplicar depois das migrações 20261222*.

-- Quem é diretor (conselhos, coordenadorias e secretaria não entram). O administrador passa em equipe_tem_setor.
create or replace function public.e_diretor() returns boolean language sql stable set search_path='' as $$
  select coalesce((public.eu_equipe()).admin
    or (public.eu_equipe()).setor in ('presidencia','vice','financeiro','administrativo','juridico','eventos','mulheres','comunicacao','fass')
    or (public.eu_equipe()).setores_adicionais && array['presidencia','vice','financeiro','administrativo','juridico','eventos','mulheres','comunicacao','fass'], false)
$$;
revoke all on function public.e_diretor() from public, anon;
grant execute on function public.e_diretor() to authenticated;

-- 1) Pedido de despesa e reembolso: entram na mesma fila de despesas do Financeiro.
alter table public.despesas
  add column if not exists solicitante_id uuid references public.usuarios_equipe(id) on delete restrict,
  add column if not exists comprovante text,
  add column if not exists chave_pix text check (length(chave_pix) <= 120),
  add column if not exists gasto_em date;
alter table public.despesas drop constraint if exists despesas_tipo_check;
alter table public.despesas add constraint despesas_tipo_check check (tipo in ('despesa','compra','reembolso'));
alter table public.despesas add constraint despesas_reembolso_check
  check (tipo <> 'reembolso' or (solicitante_id is not null and comprovante is not null and gasto_em is not null));
create index if not exists despesas_solicitante_idx on public.despesas (solicitante_id) where solicitante_id is not null;

create or replace function public.tg_despesas_fluxo() returns trigger language plpgsql security definer set search_path='' as $$
declare
  eu public.usuarios_equipe := public.eu_equipe();
  aprova boolean := coalesce(eu.admin, false) or eu.setor = 'financeiro';
  presidente boolean := coalesce(eu.admin, false) or eu.setor = 'presidencia';
  limite numeric := (select aval_acima from public.financeiro_config where id = 1);
  exige boolean; meu boolean;
  novo_aval text; obs text;
begin
  if tg_op = 'INSERT' then
    -- quem não lança despesas só consegue pedir em nome próprio
    if new.solicitante_id is not null or not public.lanca_despesa() then new.solicitante_id := eu.id; end if;
  else
    new.solicitante_id := old.solicitante_id;
    if (old.tipo = 'reembolso') <> (new.tipo = 'reembolso') then raise exception 'Um reembolso não muda de tipo. Faça outro pedido.'; end if;
  end if;
  if new.comprovante is not null and split_part(new.comprovante, '/', 1) is distinct from new.solicitante_id::text then
    raise exception 'Comprovante de outra pessoa.';
  end if;
  if new.gasto_em > (now() at time zone 'America/Campo_Grande')::date then raise exception 'A data do gasto não pode ser futura.'; end if;
  meu := new.solicitante_id = eu.id;
  -- acima do limite, ou reembolso do próprio Financeiro: precisa do aval do Presidente
  exige := (limite is not null and new.valor > limite) or (new.tipo = 'reembolso' and coalesce(meu, false));

  if tg_op = 'INSERT' then
    new.solicitado_por := eu.nome;
    new.solicitado_em := now();
    new.aval_status := null; new.aval_por := null; new.aval_em := null; new.aval_pedido_por := null; new.aval_pedido_em := null;
    if not aprova or new.solicitante_id is not null then
      new.status := 'aguardando'; new.pago_em := null; new.aprovado_por := null; new.aprovado_em := null;
    end if;
    if new.status = 'paga' and exige and not presidente then
      raise exception 'Despesa acima de R$ % precisa do aval do Presidente antes do pagamento.', limite;
    end if;
    if new.status in ('aprovada','paga') then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
    if new.status = 'aprovada' and exige then
      new.aval_status := 'pendente'; new.aval_pedido_por := eu.nome; new.aval_pedido_em := now();
    end if;
    if new.status = 'paga' then
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
    return new;
  end if;

  new.solicitado_por := old.solicitado_por;
  new.solicitado_em := old.solicitado_em;

  -- Presidente (sem ser Financeiro): só dá ou nega o aval pedido; o resto da despesa não muda.
  -- O pedido que ele mesmo fez segue a regra de quem pediu, logo abaixo.
  if presidente and not aprova and (not coalesce(meu, false) or new.aval_status is distinct from old.aval_status) then
    novo_aval := new.aval_status; obs := new.aval_obs;
    new := old;
    if novo_aval is distinct from old.aval_status then
      if old.aval_status is distinct from 'pendente' or novo_aval is null or novo_aval not in ('aprovado','negado') then
        raise exception 'Não há pedido de aval pendente nesta despesa.';
      end if;
      if novo_aval = 'negado' and coalesce(trim(obs),'') = '' then
        raise exception 'Informe o motivo ao negar o aval.';
      end if;
      new.aval_status := novo_aval; new.aval_obs := nullif(trim(obs),''); new.aval_por := eu.nome; new.aval_em := now();
    end if;
    new.atualizado_em := now();
    return new;
  end if;

  new.atualizado_em := now();

  -- Secretaria (delegada) ou o diretor que pediu: só mexe no que ainda não foi analisado
  if not aprova then
    if old.status not in ('aguardando','recusada') then
      raise exception 'Despesa já analisada pelo Financeiro: peça a alteração ao Financeiro.';
    end if;
    if new.status not in ('aguardando','cancelada') then
      raise exception 'Somente o Financeiro aprova, recusa ou registra pagamento.';
    end if;
    new.aprovado_por := null; new.aprovado_em := null;
    new.pago_em := null; new.pago_registrado_por := null;
    new.aval_status := old.aval_status; new.aval_obs := old.aval_obs; new.aval_por := old.aval_por; new.aval_em := old.aval_em;
    new.aval_pedido_por := old.aval_pedido_por; new.aval_pedido_em := old.aval_pedido_em;
    if new.status = 'aguardando' then new.motivo_recusa := null; end if;
    return new;
  end if;

  -- Financeiro: pede o aval; só o Presidente dá ou nega
  if new.aval_status is distinct from old.aval_status then
    if new.aval_status = 'pendente' then
      new.aval_pedido_por := eu.nome; new.aval_pedido_em := now(); new.aval_por := null; new.aval_em := null; new.aval_obs := null;
    elsif not presidente then
      raise exception 'Somente o Presidente dá ou nega o aval.';
    elsif new.aval_status in ('aprovado','negado') then
      new.aval_por := eu.nome; new.aval_em := now();
    end if;
  else
    new.aval_por := old.aval_por; new.aval_em := old.aval_em; new.aval_pedido_por := old.aval_pedido_por; new.aval_pedido_em := old.aval_pedido_em;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('aprovada','recusada') then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
    if new.status = 'recusada' and coalesce(trim(new.motivo_recusa),'') = '' then
      raise exception 'Informe o motivo da recusa.';
    end if;
    if new.status = 'aprovada' and new.aval_status is null and exige then
      new.aval_status := 'pendente'; new.aval_pedido_por := eu.nome; new.aval_pedido_em := now();
    end if;
    if new.status = 'paga' then
      if new.aval_status in ('pendente','negado') and not presidente then
        raise exception 'Esta despesa está aguardando ou teve o aval do Presidente negado.';
      end if;
      if new.aval_status is null and exige and not presidente then
        raise exception 'Esta despesa precisa do aval do Presidente antes do pagamento.';
      end if;
      if old.status = 'aguardando' then new.aprovado_por := eu.nome; new.aprovado_em := now(); end if;
      new.pago_registrado_por := eu.nome;
      if new.pago_em is null then new.pago_em := current_date; end if;
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_despesas_fluxo() from public, anon, authenticated;

create policy despesas_minhas on public.despesas for select to authenticated using (solicitante_id = (select (public.eu_equipe()).id));
create policy despesas_pedir on public.despesas for insert to authenticated
  with check ((select public.e_diretor()) and solicitante_id = (select (public.eu_equipe()).id) and status = 'aguardando');
create policy despesas_corrigir on public.despesas for update to authenticated
  using ((select public.e_diretor()) and solicitante_id = (select (public.eu_equipe()).id)) with check (solicitante_id = (select (public.eu_equipe()).id));

-- Produtos já comprados, para o diretor escolher ao digitar: só nome e categoria, sem valores nem salários.
create or replace function public.produtos_ja_lancados() returns table(descricao text, categoria text)
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.e_diretor() then raise exception 'Acesso negado'; end if;
  return query select distinct on (lower(trim(d.descricao))) trim(d.descricao), d.categoria from public.despesas d
    where d.tipo = 'compra' and d.status in ('aprovada','paga') order by lower(trim(d.descricao)), d.criado_em desc limit 300;
end $$;
revoke all on function public.produtos_ja_lancados() from public, anon;
grant execute on function public.produtos_ja_lancados() to authenticated;

-- Comprovantes: bucket privado, uma pasta por diretor. Lê quem enviou e quem acompanha as finanças.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 5242880, array['application/pdf','image/jpeg']) on conflict (id) do nothing;
create policy comprovantes_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and (select public.e_diretor()) and (storage.foldername(name))[1] = (select (public.eu_equipe()).id)::text);
create policy comprovantes_ler on storage.objects for select to authenticated
  using (bucket_id = 'comprovantes' and ((select public.ve_financas()) or (storage.foldername(name))[1] = (select (public.eu_equipe()).id)::text));

-- 2) Sugestões dos diretores para notícias e mídias.
create table public.sugestoes_midia (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.usuarios_equipe(id) on delete restrict,
  autor_nome text not null default '',
  tipo text not null check (tipo in ('noticia','midia','alteracao')),
  titulo text not null check (length(trim(titulo)) between 3 and 160),
  texto text not null default '' check (length(texto) <= 3000),
  link text not null default '' check (link = '' or (link ~ '^https?://' and length(link) <= 500)),
  imagem text,
  status text not null default 'nova' check (status in ('nova','producao','atendida','recusada')),
  resposta text check (length(resposta) <= 1000),
  respondido_por text,
  respondido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index sugestoes_midia_autor on public.sugestoes_midia (autor_id);
create or replace function public.cuida_sugestoes_midia() returns boolean language sql stable set search_path='' as $$
  select public.equipe_tem_setor('comunicacao') or public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('secretaria')
$$;
revoke all on function public.cuida_sugestoes_midia() from public, anon;
grant execute on function public.cuida_sugestoes_midia() to authenticated;
create or replace function public.tg_sugestoes_midia() returns trigger language plpgsql set search_path='' as $$
declare eu public.usuarios_equipe := public.eu_equipe();
begin
  if tg_op = 'INSERT' then
    new.autor_id := eu.id; new.autor_nome := eu.nome; new.status := 'nova'; new.resposta := null; new.respondido_por := null; new.respondido_em := null; new.criado_em := now();
  else
    new.autor_id := old.autor_id; new.autor_nome := old.autor_nome; new.tipo := old.tipo; new.titulo := old.titulo; new.texto := old.texto;
    new.link := old.link; new.imagem := old.imagem; new.criado_em := old.criado_em;
    if new.status = 'recusada' and coalesce(trim(new.resposta),'') = '' then raise exception 'Informe o motivo para quem sugeriu.'; end if;
    new.respondido_por := eu.nome; new.respondido_em := now();
  end if;
  return new;
end $$;
revoke execute on function public.tg_sugestoes_midia() from public, anon, authenticated;
create trigger sugestoes_midia_regra before insert or update on public.sugestoes_midia for each row execute function public.tg_sugestoes_midia();
create trigger auditoria after insert or update on public.sugestoes_midia for each row execute function public.tg_auditoria();
alter table public.sugestoes_midia enable row level security;
revoke all on public.sugestoes_midia from public, anon, authenticated;
grant select, insert, update on public.sugestoes_midia to authenticated;
create policy sm_equipe on public.sugestoes_midia for select to authenticated using ((select public.cuida_sugestoes_midia()));
create policy sm_minhas on public.sugestoes_midia for select to authenticated using (autor_id = (select (public.eu_equipe()).id));
create policy sm_enviar on public.sugestoes_midia for insert to authenticated with check ((select public.e_diretor()) and autor_id = (select (public.eu_equipe()).id));
create policy sm_atender on public.sugestoes_midia for update to authenticated using ((select public.cuida_sugestoes_midia())) with check ((select public.cuida_sugestoes_midia()));
create policy midia_sugestoes on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'sugestoes' and (select public.e_diretor()));

-- 3) FASS: materiais ortopédicos e cautelas. Só o FASS (e o administrador) lê, porque a retirada revela a saúde de alguém.
create table public.fass_materiais (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 2 and 120),
  codigo text not null default '' check (length(codigo) <= 40),
  quantidade integer not null default 1 check (quantidade between 0 and 999),
  observacao text not null default '' check (length(observacao) <= 500),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create table public.fass_cautelas (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references public.fass_materiais(id) on delete restrict,
  quantidade integer not null default 1 check (quantidade between 1 and 99),
  associado_id uuid not null references public.associados(id) on delete restrict,
  associado_nome text not null default '',
  telefone text not null default '' check (length(telefone) <= 20),
  retirado_por text not null default '' check (length(retirado_por) <= 120),
  retirado_em date not null,
  devolver_ate date not null,
  observacao text not null default '' check (length(observacao) <= 500),
  entregue_por text,
  devolvido_em date,
  devolucao_estado text check (devolucao_estado in ('bom','avariado','perdido')),
  devolucao_obs text not null default '' check (length(devolucao_obs) <= 500),
  recebido_por text,
  criado_em timestamptz not null default now(),
  check (devolver_ate >= retirado_em),
  check (devolvido_em is null or devolvido_em >= retirado_em),
  check ((devolvido_em is null) = (devolucao_estado is null))
);
create index fass_cautelas_material on public.fass_cautelas (material_id) where devolvido_em is null;
create index fass_cautelas_associado on public.fass_cautelas (associado_id);

create or replace function public.tg_fass_materiais() returns trigger language plpgsql set search_path='' as $$
declare fora integer;
begin
  if tg_op = 'UPDATE' then
    select coalesce(sum(quantidade), 0) into fora from public.fass_cautelas where material_id = new.id and devolvido_em is null;
    if new.quantidade < fora then raise exception 'Há % unidade(s) deste material com associados. A quantidade não pode ser menor.', fora; end if;
    new.criado_em := old.criado_em; new.atualizado_em := now();
  end if;
  return new;
end $$;
create or replace function public.tg_fass_cautelas() returns trigger language plpgsql set search_path='' as $$
declare m public.fass_materiais; fora integer; hoje date := (now() at time zone 'America/Campo_Grande')::date;
begin
  if tg_op = 'INSERT' then
    -- trava o material: duas retiradas ao mesmo tempo não passam do estoque
    select * into m from public.fass_materiais where id = new.material_id for update;
    if m.id is null or not m.ativo then raise exception 'Material não disponível.'; end if;
    select coalesce(sum(quantidade), 0) into fora from public.fass_cautelas where material_id = new.material_id and devolvido_em is null;
    if new.quantidade > m.quantidade - fora then raise exception 'Só há % unidade(s) disponível(is) deste material.', m.quantidade - fora; end if;
    if new.retirado_em > hoje then raise exception 'A data da retirada não pode ser futura.'; end if;
    select a.nome into new.associado_nome from public.fass_associado(new.associado_id) a;
    if new.associado_nome is null then raise exception 'Escolha um associado.'; end if;
    new.entregue_por := (public.eu_equipe()).nome; new.criado_em := now();
    new.devolvido_em := null; new.devolucao_estado := null; new.devolucao_obs := ''; new.recebido_por := null;
    return new;
  end if;
  if old.devolvido_em is not null then raise exception 'Esta cautela já foi encerrada.'; end if;
  new.material_id := old.material_id; new.quantidade := old.quantidade; new.associado_id := old.associado_id; new.associado_nome := old.associado_nome;
  new.retirado_por := old.retirado_por; new.retirado_em := old.retirado_em; new.entregue_por := old.entregue_por; new.criado_em := old.criado_em;
  if new.devolvido_em > hoje then raise exception 'A data da devolução não pode ser futura.'; end if;
  new.recebido_por := case when new.devolvido_em is not null then (public.eu_equipe()).nome end;
  if new.devolvido_em is null then new.devolucao_obs := ''; end if;
  return new;
end $$;
revoke execute on function public.tg_fass_materiais(), public.tg_fass_cautelas() from public, anon, authenticated;

-- O FASS acha o associado pelo nome ou matrícula, sem receber CPF, endereço ou nascimento.
create or replace function public.fass_associado(p_id uuid) returns table(id uuid, nome text) language plpgsql stable security definer set search_path='' as $$
begin
  if not public.equipe_tem_setor('fass') then raise exception 'Acesso negado'; end if;
  return query select a.id, a.nome from public.associados a where a.id = p_id;
end $$;
create or replace function public.fass_buscar_associado(p_termo text) returns table(id uuid, nome text, graduacao text, unidade text, matricula text, telefone text)
language plpgsql stable security definer set search_path='' as $$
declare t text := trim(coalesce(p_termo, ''));
begin
  if not public.equipe_tem_setor('fass') then raise exception 'Acesso negado'; end if;
  if length(t) < 3 then return; end if;
  return query select a.id, a.nome, a.graduacao, a.unidade, a.matricula, a.telefone from public.associados a
    where a.situacao not in ('desligado','falecido') and (position(lower(t) in lower(a.nome)) > 0 or a.matricula = t)
    order by a.nome limit 10;
end $$;
revoke all on function public.fass_associado(uuid), public.fass_buscar_associado(text) from public, anon;
grant execute on function public.fass_associado(uuid), public.fass_buscar_associado(text) to authenticated;

create trigger fass_materiais_regra before update on public.fass_materiais for each row execute function public.tg_fass_materiais();
create trigger fass_cautelas_regra before insert or update on public.fass_cautelas for each row execute function public.tg_fass_cautelas();
create trigger auditoria after insert or update on public.fass_materiais for each row execute function public.tg_auditoria();
create trigger auditoria after insert or update on public.fass_cautelas for each row execute function public.tg_auditoria();
alter table public.fass_materiais enable row level security;
alter table public.fass_cautelas enable row level security;
revoke all on public.fass_materiais, public.fass_cautelas from public, anon, authenticated;
grant select, insert, update on public.fass_materiais, public.fass_cautelas to authenticated;
create policy fm_ler on public.fass_materiais for select to authenticated using ((select public.equipe_tem_setor('fass')));
create policy fm_criar on public.fass_materiais for insert to authenticated with check ((select public.equipe_tem_setor('fass')));
create policy fm_editar on public.fass_materiais for update to authenticated using ((select public.equipe_tem_setor('fass'))) with check ((select public.equipe_tem_setor('fass')));
create policy fc_ler on public.fass_cautelas for select to authenticated using ((select public.equipe_tem_setor('fass')));
create policy fc_criar on public.fass_cautelas for insert to authenticated with check ((select public.equipe_tem_setor('fass')));
create policy fc_editar on public.fass_cautelas for update to authenticated using ((select public.equipe_tem_setor('fass'))) with check ((select public.equipe_tem_setor('fass')));
