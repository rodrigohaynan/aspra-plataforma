-- Alojamento: quartos, períodos fechados, regras e reservas pedidas pelo associado.
-- Aplicar depois das migrações 20261222*. Não altera nem apaga nenhum dado existente.
-- Começa FECHADO e vazio: quartos, vagas, valores e regras são informados pela diretoria no painel.

create function public.cuida_alojamento() returns boolean language sql stable set search_path='' as $$
  select public.equipe_tem_setor('administrativo') or public.equipe_tem_setor('secretaria')
$$;
revoke all on function public.cuida_alojamento() from public, anon;
grant execute on function public.cuida_alojamento() to authenticated;

create table public.alojamento_config (
  id int primary key default 1 check (id = 1),
  aberto boolean not null default false,
  -- 'quarto': a reserva ocupa o quarto inteiro e a diária é do quarto; 'vaga': divide o quarto e a diária é por pessoa
  modo text check (modo in ('quarto','vaga')),
  aceita_acompanhante boolean not null default false,
  max_diarias integer check (max_diarias between 1 and 60),
  antecedencia_dias integer check (antecedencia_dias between 1 and 365),
  hora_entrada time,
  hora_saida time,
  regras text not null default '' check (length(regras) <= 3000),
  atualizado_por text,
  atualizado_em timestamptz,
  check (not aberto or modo is not null)
);
insert into public.alojamento_config (id) values (1);

create table public.alojamento_quartos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  descricao text not null default '' check (length(descricao) <= 300),
  vagas integer not null check (vagas between 1 and 50),
  valor_diaria numeric(10,2) check (valor_diaria >= 0), -- vazio = ainda não definido; zero = sem custo
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create table public.alojamento_bloqueios (
  id uuid primary key default gen_random_uuid(),
  quarto_id uuid references public.alojamento_quartos(id) on delete restrict, -- vazio = todos os quartos
  inicio date not null,
  fim date not null, -- última noite fechada
  motivo text not null default '' check (length(motivo) <= 200),
  criado_por text,
  criado_em timestamptz not null default now(),
  check (fim >= inicio)
);
create table public.alojamento_reservas (
  id uuid primary key default gen_random_uuid(),
  quarto_id uuid not null references public.alojamento_quartos(id) on delete restrict,
  quarto_nome text not null default '',
  associado_id uuid references public.associados(id) on delete restrict,
  hospede text not null default '' check (length(hospede) <= 160),
  telefone text not null default '' check (length(telefone) <= 20),
  entrada date not null,
  saida date not null,
  pessoas integer not null default 1 check (pessoas between 1 and 50),
  acompanhantes text not null default '' check (length(acompanhantes) <= 500),
  observacao text not null default '' check (length(observacao) <= 500),
  valor_total numeric(10,2) check (valor_total >= 0),
  status text not null default 'solicitada' check (status in ('solicitada','confirmada','hospedada','concluida','recusada','cancelada')),
  resposta text check (length(resposta) <= 500),
  respondido_por text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  check (saida > entrada)
);
create index alojamento_reservas_quarto on public.alojamento_reservas (quarto_id, entrada) where status in ('confirmada','hospedada');
create index alojamento_reservas_associado on public.alojamento_reservas (associado_id);

-- Vagas livres em todas as noites do período. A noite da saída não conta: outro hóspede pode entrar no mesmo dia.
create function public.alojamento_livres(p_quarto uuid, p_entrada date, p_saida date, p_ignora uuid default null) returns integer
language plpgsql stable security definer set search_path='' as $$
declare q public.alojamento_quartos; modo_uso text; pico integer;
begin
  select * into q from public.alojamento_quartos where id = p_quarto;
  if q.id is null or not q.ativo then return 0; end if;
  if exists (select 1 from public.alojamento_bloqueios b where (b.quarto_id is null or b.quarto_id = p_quarto) and b.inicio < p_saida and b.fim >= p_entrada) then return 0; end if;
  select coalesce(c.modo, 'quarto') into modo_uso from public.alojamento_config c where c.id = 1;
  select coalesce(max(n.total), 0) into pico from (
    select sum(r.pessoas) as total from generate_series(p_entrada::timestamp, (p_saida - 1)::timestamp, interval '1 day') d
      join public.alojamento_reservas r on r.quarto_id = p_quarto and r.status in ('confirmada','hospedada')
        and r.id is distinct from p_ignora and r.entrada <= d::date and r.saida > d::date
      group by d
  ) n;
  if modo_uso = 'quarto' then return case when pico > 0 then 0 else q.vagas end; end if;
  return greatest(q.vagas - pico, 0);
end $$;
revoke all on function public.alojamento_livres(uuid, date, date, uuid) from public, anon, authenticated;

-- O que o associado vê ao escolher as datas: quartos e vagas livres, sem nomes de outros hóspedes.
create function public.alojamento_opcoes(p_entrada date, p_saida date)
returns table(id uuid, nome text, descricao text, vagas integer, livres integer, valor_diaria numeric)
language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(public.cuida_alojamento(), false) and (public.meu_associado() is null or not (select c.aberto from public.alojamento_config c where c.id = 1)) then
    raise exception 'As reservas não estão abertas.';
  end if;
  if p_entrada is null or p_saida is null or p_saida <= p_entrada or p_saida - p_entrada > 60 then raise exception 'Confira as datas.'; end if;
  return query select q.id, q.nome, q.descricao, q.vagas, public.alojamento_livres(q.id, p_entrada, p_saida), q.valor_diaria
    from public.alojamento_quartos q where q.ativo order by q.nome;
end $$;
revoke all on function public.alojamento_opcoes(date, date) from public, anon;
grant execute on function public.alojamento_opcoes(date, date) to authenticated;

create function public.tg_alojamento_reservas() returns trigger language plpgsql security definer set search_path='' as $$
declare
  c public.alojamento_config; q public.alojamento_quartos; livres integer;
  hoje date := (now() at time zone 'America/Campo_Grande')::date;
  ocupa boolean;
begin
  if tg_op = 'UPDATE' then
    new.associado_id := old.associado_id; new.hospede := old.hospede; new.criado_em := old.criado_em;
    if old.status in ('concluida','recusada','cancelada') then raise exception 'Esta reserva já foi encerrada.'; end if;
    if new.status <> old.status and not (
      (old.status = 'solicitada' and new.status in ('confirmada','recusada','cancelada')) or
      (old.status = 'confirmada' and new.status in ('hospedada','cancelada')) or
      (old.status = 'hospedada' and new.status = 'concluida')) then raise exception 'Mudança de situação não permitida.'; end if;
    if new.status = 'recusada' and coalesce(trim(new.resposta), '') = '' then raise exception 'Informe o motivo da recusa.'; end if;
    new.atualizado_em := now(); new.respondido_por := coalesce((public.eu_equipe()).nome, old.respondido_por);
  end if;

  select * into c from public.alojamento_config where id = 1;
  -- trava o quarto: duas confirmações ao mesmo tempo não passam das vagas
  select * into q from public.alojamento_quartos where id = new.quarto_id for update;
  if q.id is null then raise exception 'Escolha o quarto.'; end if;
  new.quarto_nome := q.nome;

  if tg_op = 'INSERT' then
    new.criado_em := now(); new.atualizado_em := null; new.resposta := null; new.respondido_por := null;
    if new.associado_id is not null then
      select a.nome, coalesce(nullif(new.telefone, ''), a.telefone, '') into new.hospede, new.telefone from public.associados a where a.id = new.associado_id;
    end if;
    if coalesce(trim(new.hospede), '') = '' then raise exception 'Informe o nome do hóspede.'; end if;
    if new.status = 'solicitada' then -- pedido feito pelo associado
      if not c.aberto then raise exception 'As reservas não estão abertas.'; end if;
      if not exists (select 1 from public.associados a where a.id = new.associado_id and a.situacao = 'ativo') then
        raise exception 'A reserva é só para associado com a situação ativa. Fale com a Secretaria.';
      end if;
      if new.entrada < hoje then raise exception 'A entrada não pode ser em uma data que já passou.'; end if;
      if c.max_diarias is not null and new.saida - new.entrada > c.max_diarias then raise exception 'O limite é de % diária(s) por reserva.', c.max_diarias; end if;
      if c.antecedencia_dias is not null and new.entrada - hoje > c.antecedencia_dias then raise exception 'A reserva pode ser pedida com até % dias de antecedência.', c.antecedencia_dias; end if;
      if new.pessoas > 1 and not c.aceita_acompanhante then raise exception 'O alojamento não está recebendo acompanhantes.'; end if;
      if (select count(*) from public.alojamento_reservas r where r.associado_id = new.associado_id and r.status in ('solicitada','confirmada')) >= 3 then
        raise exception 'Você já tem 3 reservas em andamento.';
      end if;
      new.valor_total := null;
    else
      new.respondido_por := (public.eu_equipe()).nome;
    end if;
    -- o valor sai do cadastro do quarto; a equipe pode informar outro
    new.valor_total := coalesce(new.valor_total, q.valor_diaria * (new.saida - new.entrada) * case when c.modo = 'vaga' then new.pessoas else 1 end);
  end if;

  ocupa := tg_op = 'INSERT' or (new.status in ('confirmada','hospedada') and (old.status = 'solicitada'
    or new.quarto_id <> old.quarto_id or new.entrada <> old.entrada or new.saida <> old.saida or new.pessoas <> old.pessoas));
  if ocupa then
    if new.pessoas > q.vagas then raise exception 'Este quarto recebe até % pessoa(s).', q.vagas; end if;
    if new.saida - new.entrada > 60 then raise exception 'Confira as datas: o limite é de 60 diárias.'; end if;
    livres := public.alojamento_livres(new.quarto_id, new.entrada, new.saida, new.id);
    if new.pessoas > livres then raise exception 'Não há vaga neste quarto para essas datas.'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.tg_alojamento_reservas() from public, anon, authenticated;
create trigger alojamento_reservas_regra before insert or update on public.alojamento_reservas for each row execute function public.tg_alojamento_reservas();

create function public.tg_alojamento_quartos() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.criado_em := old.criado_em; new.atualizado_em := now();
  if (new.vagas < old.vagas or (old.ativo and not new.ativo)) and exists (
    select 1 from public.alojamento_reservas r where r.quarto_id = new.id and r.status in ('confirmada','hospedada') and r.saida > (now() at time zone 'America/Campo_Grande')::date
  ) then raise exception 'Há reservas confirmadas neste quarto. Troque de quarto ou cancele antes de diminuir as vagas ou fechar.'; end if;
  return new;
end $$;
create function public.tg_alojamento_bloqueios() returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.alojamento_quartos where new.quarto_id is null or id = new.quarto_id order by id for update;
  if exists (select 1 from public.alojamento_reservas r where (new.quarto_id is null or r.quarto_id = new.quarto_id)
    and r.status in ('confirmada','hospedada') and r.entrada <= new.fim and r.saida > new.inicio) then
    raise exception 'Há reserva confirmada nesse período. Resolva a reserva antes de fechar.';
  end if;
  new.criado_por := (public.eu_equipe()).nome; new.criado_em := now();
  return new;
end $$;
create function public.tg_alojamento_config() returns trigger language plpgsql security definer set search_path='' as $$
begin
  new.atualizado_por := (public.eu_equipe()).nome; new.atualizado_em := now();
  return new;
end $$;
revoke execute on function public.tg_alojamento_quartos(), public.tg_alojamento_bloqueios(), public.tg_alojamento_config() from public, anon, authenticated;
create trigger alojamento_quartos_regra before update on public.alojamento_quartos for each row execute function public.tg_alojamento_quartos();
create trigger alojamento_bloqueios_regra before insert on public.alojamento_bloqueios for each row execute function public.tg_alojamento_bloqueios();
create trigger alojamento_config_autor before update on public.alojamento_config for each row execute function public.tg_alojamento_config();
create trigger auditoria after update on public.alojamento_config for each row execute function public.tg_auditoria();
create trigger auditoria after insert or update on public.alojamento_quartos for each row execute function public.tg_auditoria();
create trigger auditoria after insert or delete on public.alojamento_bloqueios for each row execute function public.tg_auditoria();
create trigger auditoria after insert or update on public.alojamento_reservas for each row execute function public.tg_auditoria();

-- O associado desiste do próprio pedido até a véspera da entrada.
create function public.cancelar_reserva_alojamento(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  update public.alojamento_reservas set status = 'cancelada'
    where id = p_id and associado_id = public.meu_associado()
      and (status = 'solicitada' or (status = 'confirmada' and entrada > (now() at time zone 'America/Campo_Grande')::date));
  if not found then raise exception 'Esta reserva não pode mais ser cancelada por aqui. Fale com a Secretaria.'; end if;
end $$;
revoke all on function public.cancelar_reserva_alojamento(uuid) from public, anon;
grant execute on function public.cancelar_reserva_alojamento(uuid) to authenticated;

alter table public.alojamento_config enable row level security;
alter table public.alojamento_quartos enable row level security;
alter table public.alojamento_bloqueios enable row level security;
alter table public.alojamento_reservas enable row level security;
revoke all on public.alojamento_config, public.alojamento_quartos, public.alojamento_bloqueios, public.alojamento_reservas from public, anon, authenticated;
grant select, update on public.alojamento_config to authenticated;
grant select, insert, update on public.alojamento_quartos, public.alojamento_reservas to authenticated;
grant select, insert, delete on public.alojamento_bloqueios to authenticated;
create policy aloj_cfg_ler on public.alojamento_config for select to authenticated using ((select public.cuida_alojamento()) or (select public.meu_associado()) is not null);
create policy aloj_cfg_editar on public.alojamento_config for update to authenticated using ((select public.cuida_alojamento())) with check ((select public.cuida_alojamento()));
create policy aloj_q_ler on public.alojamento_quartos for select to authenticated using ((select public.cuida_alojamento()));
create policy aloj_q_criar on public.alojamento_quartos for insert to authenticated with check ((select public.cuida_alojamento()));
create policy aloj_q_editar on public.alojamento_quartos for update to authenticated using ((select public.cuida_alojamento())) with check ((select public.cuida_alojamento()));
create policy aloj_b_ler on public.alojamento_bloqueios for select to authenticated using ((select public.cuida_alojamento()));
create policy aloj_b_criar on public.alojamento_bloqueios for insert to authenticated with check ((select public.cuida_alojamento()));
create policy aloj_b_tirar on public.alojamento_bloqueios for delete to authenticated using ((select public.cuida_alojamento()));
create policy aloj_r_equipe on public.alojamento_reservas for select to authenticated using ((select public.cuida_alojamento()));
create policy aloj_r_minhas on public.alojamento_reservas for select to authenticated using (associado_id = (select public.meu_associado()));
create policy aloj_r_pedir on public.alojamento_reservas for insert to authenticated with check (status = 'solicitada' and associado_id = (select public.meu_associado()));
create policy aloj_r_registrar on public.alojamento_reservas for insert to authenticated with check (status = 'confirmada' and (select public.cuida_alojamento()));
create policy aloj_r_atender on public.alojamento_reservas for update to authenticated using ((select public.cuida_alojamento())) with check ((select public.cuida_alojamento()));
