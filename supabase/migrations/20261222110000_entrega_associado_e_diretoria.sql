-- Entrega: mensalidades com Pix e boleto, jurídico e sugestões do associado,
-- aprovação dupla de notícias e encaminhamento do Fale conosco.

-- 1) Boleto volta a ser uma forma de pagamento válida.
create or replace function public.associado_regra_mensalidade() returns trigger language plpgsql set search_path='' as $$
begin
 if new.situacao in ('desligado','falecido') then return new; end if;
 if new.categoria_associativa='mantenedor' then
  new.mensalidade:=40.00; if new.forma_pagamento is distinct from 'boleto' then new.forma_pagamento:='pix'; end if;
 else
  new.mensalidade:=89.18;
  if new.forma_pagamento is null or new.forma_pagamento not in ('econsig','pix','boleto') then new.forma_pagamento:='econsig'; end if;
 end if;
 return new;
end $$;

-- Cadastro do associado que está logado (desligado e falecido não entram).
create or replace function public.meu_associado() returns uuid language sql stable security definer set search_path='' as $$
  select id from public.associados where auth_user_id = auth.uid() and situacao not in ('desligado','falecido') limit 1
$$;
revoke all on function public.meu_associado() from public, anon;
grant execute on function public.meu_associado() to authenticated;

-- 2) Mensalidades: o Financeiro lança e dá baixa; o associado vê só as dele.
create table public.mensalidades (
  id uuid primary key default gen_random_uuid(),
  associado_id uuid not null references public.associados(id) on delete restrict,
  competencia date not null check (extract(day from competencia) = 1),
  valor numeric(10,2) not null check (valor > 0),
  situacao text not null default 'em_aberto' check (situacao in ('em_aberto','paga','isenta')),
  forma text not null check (forma in ('econsig','pix','boleto')),
  vencimento date,
  pago_em date,
  boleto text,
  registrado_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  unique (associado_id, competencia),
  check ((situacao = 'paga') = (pago_em is not null))
);
create index mensalidades_competencia on public.mensalidades (competencia);
alter table public.mensalidades enable row level security;
revoke all on public.mensalidades from public, anon, authenticated;
grant select, insert, update on public.mensalidades to authenticated;
create policy mens_equipe on public.mensalidades for select to authenticated using ((select public.ve_financas()));
create policy mens_minhas on public.mensalidades for select to authenticated using (associado_id = (select public.meu_associado()));
create policy mens_incluir on public.mensalidades for insert to authenticated with check ((select public.aprova_despesa()));
create policy mens_editar on public.mensalidades for update to authenticated using ((select public.aprova_despesa())) with check ((select public.aprova_despesa()));

create or replace function public.tg_mensalidades() returns trigger language plpgsql set search_path='' as $$
begin
  new.registrado_por := coalesce((public.eu_equipe()).nome, new.registrado_por);
  if tg_op = 'UPDATE' then
    new.associado_id := old.associado_id; new.competencia := old.competencia; new.atualizado_em := now();
  end if;
  if new.boleto is not null and split_part(new.boleto, '/', 1) <> new.associado_id::text then raise exception 'Boleto de outro associado.'; end if;
  return new;
end $$;
revoke execute on function public.tg_mensalidades() from public, anon, authenticated;
create trigger mensalidades_regra before insert or update on public.mensalidades for each row execute function public.tg_mensalidades();
create trigger auditoria after insert or update or delete on public.mensalidades for each row execute function public.tg_auditoria();

-- 3) Dados do Pix da associação: uma linha só, vazia até o Financeiro preencher.
create table public.pagamento_config (
  id integer primary key default 1 check (id = 1),
  pix_chave text not null default '',
  pix_titular text not null default '',
  instrucao text not null default '',
  atualizado_em timestamptz,
  atualizado_por text
);
insert into public.pagamento_config (id) values (1);
alter table public.pagamento_config enable row level security;
revoke all on public.pagamento_config from public, anon, authenticated;
grant select, update on public.pagamento_config to authenticated;
create policy pix_ler on public.pagamento_config for select to authenticated using ((select public.meu_associado()) is not null or (select public.e_equipe()));
create policy pix_editar on public.pagamento_config for update to authenticated using ((select public.aprova_despesa())) with check ((select public.aprova_despesa()));
create or replace function public.tg_pagamento_config() returns trigger language plpgsql set search_path='' as $$
begin new.atualizado_em := now(); new.atualizado_por := (public.eu_equipe()).nome; return new; end $$;
revoke execute on function public.tg_pagamento_config() from public, anon, authenticated;
create trigger pagamento_config_quem before update on public.pagamento_config for each row execute function public.tg_pagamento_config();
create trigger auditoria after update on public.pagamento_config for each row execute function public.tg_auditoria();

-- Boletos: bucket privado, uma pasta por associado.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('boletos', 'boletos', false, 5242880, array['application/pdf']) on conflict (id) do nothing;
create policy boletos_enviar on storage.objects for insert to authenticated with check (bucket_id = 'boletos' and (select public.aprova_despesa()));
create policy boletos_ler on storage.objects for select to authenticated
  using (bucket_id = 'boletos' and ((select public.ve_financas()) or (storage.foldername(name))[1] = (select public.meu_associado())::text));

-- 4) Pedidos do associado ao Jurídico. Só o setor Jurídico (e o administrador) lê o conteúdo.
create table public.juridico_pedidos (
  id uuid primary key default gen_random_uuid(),
  associado_id uuid not null references public.associados(id) on delete restrict,
  assunto text not null check (length(trim(assunto)) between 3 and 120),
  descricao text not null default '' check (length(descricao) <= 2000),
  preferencia text not null default '' check (length(preferencia) <= 200),
  status text not null default 'solicitado' check (status in ('solicitado','agendado','realizado','cancelado')),
  agendado_para timestamptz,
  atendente text,
  resposta text check (length(resposta) <= 2000),
  respondido_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  check (status <> 'agendado' or agendado_para is not null)
);
alter table public.juridico_pedidos enable row level security;
revoke all on public.juridico_pedidos from public, anon, authenticated;
grant select, insert, update on public.juridico_pedidos to authenticated;
create policy jur_equipe on public.juridico_pedidos for select to authenticated using ((select public.equipe_tem_setor('juridico')));
create policy jur_meus on public.juridico_pedidos for select to authenticated using (associado_id = (select public.meu_associado()));
create policy jur_pedir on public.juridico_pedidos for insert to authenticated with check (associado_id = (select public.meu_associado()));
create policy jur_atender on public.juridico_pedidos for update to authenticated using ((select public.equipe_tem_setor('juridico'))) with check ((select public.equipe_tem_setor('juridico')));

create or replace function public.tg_juridico_pedidos() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.juridico_pedidos where associado_id = new.associado_id and status in ('solicitado','agendado')) >= 3 then
      raise exception 'Você já tem 3 pedidos em andamento. Aguarde o retorno do Jurídico.';
    end if;
    new.status := 'solicitado'; new.agendado_para := null; new.atendente := null; new.resposta := null; new.respondido_por := null; new.criado_em := now();
  else
    new.associado_id := old.associado_id; new.assunto := old.assunto; new.descricao := old.descricao; new.preferencia := old.preferencia; new.criado_em := old.criado_em;
    new.atualizado_em := now(); new.respondido_por := coalesce((public.eu_equipe()).nome, old.respondido_por);
  end if;
  return new;
end $$;
revoke execute on function public.tg_juridico_pedidos() from public, anon, authenticated;
create trigger juridico_pedidos_regra before insert or update on public.juridico_pedidos for each row execute function public.tg_juridico_pedidos();

-- O associado só pode desistir do próprio pedido.
create or replace function public.cancelar_pedido_juridico(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.juridico_pedidos set status = 'cancelado' where id = p_id and associado_id = public.meu_associado() and status in ('solicitado','agendado');
  if not found then raise exception 'Este pedido não pode mais ser cancelado.'; end if;
end $$;
revoke all on function public.cancelar_pedido_juridico(uuid) from public, anon;
grant execute on function public.cancelar_pedido_juridico(uuid) to authenticated;

-- 5) Sugestões e elogios à diretoria.
create table public.sugestoes (
  id uuid primary key default gen_random_uuid(),
  associado_id uuid not null references public.associados(id) on delete restrict,
  tipo text not null check (tipo in ('sugestao','elogio')),
  texto text not null check (length(trim(texto)) between 5 and 2000),
  resposta text check (length(resposta) <= 2000),
  respondido_por text,
  respondido_em timestamptz,
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);
create or replace function public.ve_sugestoes() returns boolean language sql stable set search_path='' as $$
  select coalesce((public.eu_equipe()).admin or (public.eu_equipe()).setor in ('presidencia','vice','secretaria'), false)
$$;
revoke all on function public.ve_sugestoes() from public, anon;
grant execute on function public.ve_sugestoes() to authenticated;
alter table public.sugestoes enable row level security;
revoke all on public.sugestoes from public, anon, authenticated;
grant select, insert, update on public.sugestoes to authenticated;
create policy sug_equipe on public.sugestoes for select to authenticated using ((select public.ve_sugestoes()));
create policy sug_minhas on public.sugestoes for select to authenticated using (associado_id = (select public.meu_associado()));
create policy sug_enviar on public.sugestoes for insert to authenticated with check (associado_id = (select public.meu_associado()));
create policy sug_responder on public.sugestoes for update to authenticated using ((select public.ve_sugestoes())) with check ((select public.ve_sugestoes()));
create or replace function public.tg_sugestoes() returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.sugestoes where associado_id = new.associado_id and criado_em > now() - interval '1 day') >= 5 then raise exception 'Você já enviou 5 mensagens hoje. Tente amanhã.'; end if;
    new.resposta := null; new.respondido_por := null; new.respondido_em := null; new.lida := false; new.criado_em := now();
  else
    new.associado_id := old.associado_id; new.tipo := old.tipo; new.texto := old.texto; new.criado_em := old.criado_em;
    if new.resposta is distinct from old.resposta then new.respondido_por := (public.eu_equipe()).nome; new.respondido_em := now(); new.lida := true;
    else new.respondido_por := old.respondido_por; new.respondido_em := old.respondido_em; end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_sugestoes() from public, anon, authenticated;
create trigger sugestoes_regra before insert or update on public.sugestoes for each row execute function public.tg_sugestoes();

-- 6) Notícias: ocultar sem excluir e publicar só com a aprovação do Presidente E da Comunicação (pessoas diferentes).
alter table public.noticias
  add column if not exists oculta boolean not null default false,
  add column if not exists enviada_aprovacao boolean not null default false,
  add column if not exists aprov_presidente_por text, add column if not exists aprov_presidente_id uuid, add column if not exists aprov_presidente_em timestamptz,
  add column if not exists aprov_comunicacao_por text, add column if not exists aprov_comunicacao_id uuid, add column if not exists aprov_comunicacao_em timestamptz;
drop policy if exists not_publico on public.noticias;
create policy not_publico on public.noticias for select to anon, authenticated using (publicada and not oculta and publicada_em <= now());

-- Aqui o administrador NÃO passa por cima: vale o setor (ou a pasta adicional) da pessoa.
create or replace function public.papel_noticia(p text) returns boolean language sql stable set search_path='' as $$
  select coalesce((public.eu_equipe()).setor = p or p = any((public.eu_equipe()).setores_adicionais), false)
$$;
revoke all on function public.papel_noticia(text) from public, anon;
grant execute on function public.papel_noticia(text) to authenticated;

create or replace function public.tg_noticias_aprovacao() returns trigger language plpgsql set search_path='' as $$
declare u public.usuarios_equipe; mudou boolean;
begin
  if auth.role() is distinct from 'authenticated' then return new; end if;
  u := public.eu_equipe();
  if tg_op = 'INSERT' then
    new.publicada := false; new.oculta := false;
    new.aprov_presidente_por := null; new.aprov_presidente_id := null; new.aprov_presidente_em := null;
    new.aprov_comunicacao_por := null; new.aprov_comunicacao_id := null; new.aprov_comunicacao_em := null;
    return new;
  end if;
  mudou := (new.titulo, new.resumo, new.corpo, new.imagem, new.categoria, new.slug) is distinct from (old.titulo, old.resumo, old.corpo, old.imagem, old.categoria, old.slug);
  -- mudar o conteúdo pede nova aprovação
  if mudou then
    new.aprov_presidente_por := null; new.aprov_presidente_id := null; new.aprov_presidente_em := null;
    new.aprov_comunicacao_por := null; new.aprov_comunicacao_id := null; new.aprov_comunicacao_em := null;
    new.publicada := false;
    return new;
  end if;
  -- cada um só registra a própria aprovação; nome e hora vêm do servidor
  if new.aprov_presidente_id is distinct from old.aprov_presidente_id then
    if not public.papel_noticia('presidencia') or old.aprov_comunicacao_id = u.id then raise exception 'Esta aprovação é do Presidente e precisa ser de outra pessoa.'; end if;
    new.aprov_presidente_id := u.id; new.aprov_presidente_por := u.nome; new.aprov_presidente_em := now();
  else
    new.aprov_presidente_por := old.aprov_presidente_por; new.aprov_presidente_em := old.aprov_presidente_em;
  end if;
  if new.aprov_comunicacao_id is distinct from old.aprov_comunicacao_id then
    if not public.papel_noticia('comunicacao') or new.aprov_presidente_id = u.id then raise exception 'Esta aprovação é da Comunicação e precisa ser de outra pessoa.'; end if;
    new.aprov_comunicacao_id := u.id; new.aprov_comunicacao_por := u.nome; new.aprov_comunicacao_em := now();
  else
    new.aprov_comunicacao_por := old.aprov_comunicacao_por; new.aprov_comunicacao_em := old.aprov_comunicacao_em;
  end if;
  -- as já publicadas antes desta regra continuam no ar enquanto o conteúdo não mudar
  new.publicada := old.publicada or (new.aprov_presidente_id is not null and new.aprov_comunicacao_id is not null);
  return new;
end $$;
revoke execute on function public.tg_noticias_aprovacao() from public, anon, authenticated;
create trigger b_aprovacao before insert or update on public.noticias for each row execute function public.tg_noticias_aprovacao();

-- Comunicação passa a ver e editar notícias.
create policy not_comunicacao on public.noticias for all to authenticated using ((select public.papel_noticia('comunicacao'))) with check ((select public.papel_noticia('comunicacao')));
create policy midia_noticias_comunicacao on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'noticias' and (select public.papel_noticia('comunicacao')));

-- 7) Fale conosco: situação, encaminhamento ao diretor e histórico.
alter table public.contatos_site
  add column if not exists situacao text not null default 'nova' check (situacao in ('nova','encaminhada','respondida')),
  add column if not exists encaminhada_para uuid references public.usuarios_equipe(id) on delete set null,
  add column if not exists encaminhada_nome text;
update public.contatos_site set situacao = 'respondida' where lida and situacao = 'nova';
create table public.contatos_historico (
  id uuid primary key default gen_random_uuid(),
  contato_id uuid not null references public.contatos_site(id) on delete cascade,
  acao text not null check (acao in ('encaminhou','respondeu','reabriu','anotou')),
  texto text not null default '' check (length(texto) <= 2000),
  quem text not null default '',
  criado_em timestamptz not null default now()
);
create index contatos_historico_contato on public.contatos_historico (contato_id);
alter table public.contatos_historico enable row level security;
revoke all on public.contatos_historico from public, anon, authenticated;
grant select on public.contatos_historico to authenticated;
-- o diretor que recebeu a mensagem também a lê, mesmo sem o módulo Fale conosco
create policy ct_encaminhada on public.contatos_site for select to authenticated using (encaminhada_para is not null and encaminhada_para = (select (public.eu_equipe()).id));
create policy cth_ler on public.contatos_historico for select to authenticated using (exists (select 1 from public.contatos_site c where c.id = contato_id));
-- o site só cria mensagem nova, sem encaminhamento
drop policy if exists ct_site on public.contatos_site;
create policy ct_site on public.contatos_site for insert to anon, authenticated with check (not lida and situacao = 'nova' and encaminhada_para is null and encaminhada_nome is null);

create or replace function public.contato_mover(p_id uuid, p_acao text, p_texto text default '', p_para uuid default null) returns void
language plpgsql security definer set search_path='' as $$
declare u public.usuarios_equipe; c public.contatos_site; d public.usuarios_equipe;
begin
  u := public.eu_equipe();
  select * into c from public.contatos_site where id = p_id for update;
  if u.id is null or c.id is null or not (public.pode_editar('contatos') or c.encaminhada_para = u.id) then raise exception 'Sem permissão para esta mensagem.'; end if;
  if p_acao = 'encaminhou' then
    select * into d from public.usuarios_equipe where id = p_para and ativo;
    if d.id is null then raise exception 'Escolha quem vai receber.'; end if;
    update public.contatos_site set situacao = 'encaminhada', encaminhada_para = d.id, encaminhada_nome = d.nome, lida = true where id = p_id;
  elsif p_acao = 'respondeu' then update public.contatos_site set situacao = 'respondida', lida = true where id = p_id;
  elsif p_acao = 'reabriu' then update public.contatos_site set situacao = case when encaminhada_para is null then 'nova' else 'encaminhada' end, lida = encaminhada_para is not null where id = p_id;
  elsif p_acao <> 'anotou' then raise exception 'Ação inválida.';
  end if;
  insert into public.contatos_historico (contato_id, acao, texto, quem)
  values (p_id, p_acao, case when p_acao = 'encaminhou' then 'Para ' || d.nome || case when coalesce(p_texto,'') <> '' then ': ' || p_texto else '' end else coalesce(p_texto,'') end, u.nome);
end $$;
revoke all on function public.contato_mover(uuid, text, text, uuid) from public, anon;
grant execute on function public.contato_mover(uuid, text, text, uuid) to authenticated;

-- 8) Número de sócio único, gerado no servidor. Os existentes nunca mudam.
create or replace function public.tg_numero_socio() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op = 'UPDATE' then
    if nullif(old.numero_carteirinha, '') is not null then new.numero_carteirinha := old.numero_carteirinha; return new; end if;
  end if;
  if nullif(new.numero_carteirinha, '') is null or exists (select 1 from public.associados where numero_carteirinha = new.numero_carteirinha and id <> new.id) then
    perform pg_advisory_xact_lock(hashtext('numero_socio'));
    select (greatest(2026000, coalesce(max(numero_carteirinha::bigint), 0)) + 1)::text into new.numero_carteirinha
      from public.associados where numero_carteirinha ~ '^\d{1,9}$';
  end if;
  return new;
end $$;
revoke execute on function public.tg_numero_socio() from public, anon, authenticated;
create trigger numero_socio before insert or update of numero_carteirinha on public.associados for each row execute function public.tg_numero_socio();
