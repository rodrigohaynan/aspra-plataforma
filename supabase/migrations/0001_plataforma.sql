-- =====================================================================
-- Plataforma ASPRA-MS · CRM da diretoria + site do associado
-- Execute INTEIRA, uma vez, no SQL Editor de um projeto Supabase da ASPRA.
-- Instalada no projeto próprio "aspra-plataforma" (separado do jurídico).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tabelas ----------
create table if not exists public.usuarios_equipe (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  nome text not null,
  cpf text not null unique check (cpf ~ '^\d{11}$'),
  cargo text not null default '',
  setor text not null check (setor in ('presidencia','vice','secretaria','financeiro','administrativo','juridico','eventos','mulheres','conselho_fiscal')),
  admin boolean not null default false,
  ativo boolean not null default true,
  permissoes jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create table if not exists public.associados (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  nome text not null,
  nome_guerra text,
  cpf text,
  matricula text,
  graduacao text,
  corporacao text check (corporacao in ('PMMS','CBMMS')),
  unidade text,
  situacao_funcional text,
  nascimento date,
  telefone text,
  email text,
  cidade text,
  endereco text,
  forma_pagamento text check (forma_pagamento in ('econsig','pix','boleto')),
  mensalidade numeric(10,2) default 40,
  situacao text not null default 'ativo' check (situacao in ('ativo','pendente','inadimplente','licenciado','desligado','falecido')),
  filiado_em date,
  numero_carteirinha text unique,
  dependentes jsonb not null default '[]'::jsonb,
  observacoes text,
  foto text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);
create unique index if not exists associados_cpf_unico on public.associados (cpf) where cpf is not null and cpf <> '';
create index if not exists associados_nome_idx on public.associados (lower(nome));

create table if not exists public.filiacoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  cpf text not null,
  matricula text, graduacao text, corporacao text, unidade text, situacao_funcional text,
  nascimento date, telefone text not null, email text, cidade text, endereco text,
  forma_pagamento text not null default 'econsig',
  documento_foto text, -- caminho no bucket PRIVADO "documentos"
  aceite_estatuto boolean not null default false,
  status text not null default 'recebida' check (status in ('recebida','aprovada','recusada')),
  motivo text,
  criado_em timestamptz not null default now()
);

create table if not exists public.noticias (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  slug text not null unique,
  categoria text not null,
  resumo text not null default '',
  corpo text not null default '',
  imagem text,
  autor text,
  destaque boolean not null default false,
  publicada boolean not null default false,
  publicada_em timestamptz not null default now(),
  legenda_social text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);

create table if not exists public.eventos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  inicio timestamptz not null,
  fim timestamptz,
  local text,
  descricao text,
  agenda text not null default 'diretoria' check (agenda in ('diretoria','secretaria','juridico','eventos')),
  publico boolean not null default false,
  pauta text,
  ata text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);

create table if not exists public.parceiros (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  categoria text not null default '',
  desconto text not null default '',
  descricao text, cidade text, telefone text, site text, logo text,
  contrato_inicio date, contrato_fim date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz
);

create table if not exists public.oficios (
  id uuid primary key default gen_random_uuid(),
  numero integer,
  ano integer not null default extract(year from now())::int,
  destinatario text not null,
  cargo_destinatario text,
  assunto text not null,
  corpo text not null default '',
  setor text not null,
  assinante text not null default '',
  prazo_resposta date,
  status text not null default 'rascunho' check (status in ('rascunho','enviado','respondido')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz,
  unique (numero, ano)
);

create table if not exists public.avisos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  texto text not null default '',
  publico text not null default 'associados' check (publico in ('associados','equipe')),
  criado_em timestamptz not null default now()
);

create table if not exists public.contatos_site (
  id uuid primary key default gen_random_uuid(),
  nome text not null, telefone text, email text,
  assunto text not null default 'Dúvida',
  mensagem text not null,
  lida boolean not null default false,
  criado_em timestamptz not null default now()
);

create table if not exists public.modelos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'livre',
  nome text not null,
  texto text not null
);

create table if not exists public.auditoria (
  id uuid primary key default gen_random_uuid(),
  quem text not null,
  acao text not null,
  tabela text not null,
  registro text,
  criado_em timestamptz not null default now()
);

-- ---------- permissões por setor (espelha src/lib/auth.ts) ----------
create or replace function public.eu_equipe() returns public.usuarios_equipe
language sql stable security definer set search_path = public as $$
  select * from public.usuarios_equipe where auth_user_id = auth.uid() and ativo limit 1
$$;

create or replace function public.nivel_modulo(modulo text) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  u public.usuarios_equipe;
  padrao jsonb := '{
    "presidencia": {"painel":"editar","associados":"editar","importar":"editar","filiacoes":"editar","noticias":"editar","agenda":"editar","oficios":"editar","parceiros":"editar","mensagens":"editar","contatos":"editar","usuarios":"ver"},
    "vice":        {"painel":"editar","associados":"editar","importar":"editar","filiacoes":"editar","noticias":"editar","agenda":"editar","oficios":"editar","parceiros":"editar","mensagens":"editar","contatos":"editar","usuarios":"ver"},
    "secretaria":  {"painel":"ver","associados":"editar","importar":"editar","filiacoes":"editar","noticias":"editar","agenda":"editar","oficios":"editar","parceiros":"editar","mensagens":"editar","contatos":"editar"},
    "financeiro":  {"painel":"ver","associados":"ver","importar":"editar","filiacoes":"ver","agenda":"ver","oficios":"ver","parceiros":"ver","mensagens":"editar"},
    "administrativo": {"painel":"ver","associados":"ver","agenda":"editar","oficios":"editar","parceiros":"editar","contatos":"editar","noticias":"ver"},
    "juridico":    {"painel":"ver","associados":"ver","agenda":"editar","noticias":"editar","oficios":"ver"},
    "eventos":     {"painel":"ver","agenda":"editar","noticias":"editar","parceiros":"ver","mensagens":"editar"},
    "mulheres":    {"painel":"ver","agenda":"editar","noticias":"editar","mensagens":"ver"},
    "conselho_fiscal": {"painel":"ver","associados":"ver","agenda":"ver","oficios":"ver","parceiros":"ver"}
  }';
begin
  u := public.eu_equipe();
  if u.id is null then return 'nenhum'; end if;
  if u.admin then return 'editar'; end if;
  return coalesce(u.permissoes ->> modulo, padrao -> u.setor ->> modulo, 'nenhum');
end $$;

create or replace function public.pode_ver(modulo text) returns boolean
language sql stable as $$ select public.nivel_modulo(modulo) <> 'nenhum' $$;
create or replace function public.pode_editar(modulo text) returns boolean
language sql stable as $$ select public.nivel_modulo(modulo) = 'editar' $$;
create or replace function public.e_equipe() returns boolean
language sql stable as $$ select (public.eu_equipe()).id is not null $$;

-- ---------- login único: quem sou eu? ----------
create or replace function public.minha_conta() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u public.usuarios_equipe; a public.associados;
begin
  u := public.eu_equipe();
  if u.id is not null then
    return jsonb_build_object('tipo','equipe','usuario', to_jsonb(u) - 'auth_user_id');
  end if;
  select * into a from public.associados where auth_user_id = auth.uid() and situacao not in ('desligado','falecido');
  if a.id is not null then
    return jsonb_build_object('tipo','associado','associado', to_jsonb(a) - 'auth_user_id');
  end if;
  return null;
end $$;

-- validação pública da carteirinha (QR Code): devolve só o necessário
create or replace function public.validar_carteirinha(numero text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('nome_guerra', coalesce(nome_guerra, split_part(nome,' ',1)), 'graduacao', graduacao,
                            'numero_carteirinha', numero_carteirinha, 'situacao', situacao)
  from public.associados where numero_carteirinha = numero limit 1
$$;

-- ---------- gatilhos ----------
create or replace function public.tg_oficio_numero() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.numero is null then
    perform pg_advisory_xact_lock(hashtext('oficio-' || new.ano));
    select coalesce(max(numero), 0) + 1 into new.numero from public.oficios where ano = new.ano;
  end if;
  return new;
end $$;
drop trigger if exists oficio_numero on public.oficios;
create trigger oficio_numero before insert on public.oficios for each row execute function public.tg_oficio_numero();

create or replace function public.tg_cpf_vazio() returns trigger language plpgsql as $$
begin
  new.cpf := nullif(regexp_replace(coalesce(new.cpf,''), '\D', '', 'g'), '');
  return new;
end $$;
drop trigger if exists associados_cpf on public.associados;
create trigger associados_cpf before insert or update on public.associados for each row execute function public.tg_cpf_vazio();

create or replace function public.tg_auditoria() returns trigger
language plpgsql security definer set search_path = public as $$
declare quem text; reg text;
begin
  quem := coalesce((public.eu_equipe()).nome, case when auth.uid() is null then 'Site (público)' else 'Associado' end);
  if tg_op = 'DELETE' then reg := old.id::text; else reg := new.id::text; end if;
  insert into public.auditoria (quem, acao, tabela, registro)
  values (quem, case tg_op when 'INSERT' then 'incluiu' when 'UPDATE' then 'editou' else 'excluiu' end,
          tg_table_name, reg);
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
do $$ declare t text; begin
  foreach t in array array['associados','filiacoes','noticias','eventos','parceiros','oficios','avisos','modelos','usuarios_equipe'] loop
    execute format('drop trigger if exists auditoria on public.%I', t);
    execute format('create trigger auditoria after insert or update or delete on public.%I for each row execute function public.tg_auditoria()', t);
  end loop;
end $$;

-- ---------- RLS ----------
alter table public.usuarios_equipe enable row level security;
alter table public.associados enable row level security;
alter table public.filiacoes enable row level security;
alter table public.noticias enable row level security;
alter table public.eventos enable row level security;
alter table public.parceiros enable row level security;
alter table public.oficios enable row level security;
alter table public.avisos enable row level security;
alter table public.contatos_site enable row level security;
alter table public.modelos enable row level security;
alter table public.auditoria enable row level security;

-- equipe
create policy equipe_ler on public.usuarios_equipe for select to authenticated using (public.e_equipe());
create policy equipe_admin on public.usuarios_equipe for all to authenticated
  using ((public.eu_equipe()).admin) with check ((public.eu_equipe()).admin);

-- associados: toda a equipe ativa lê (painel, mensagens); quem edita depende do setor; o associado vê só o próprio
create policy assoc_equipe_ler on public.associados for select to authenticated using (public.e_equipe());
create policy assoc_proprio on public.associados for select to authenticated using (auth_user_id = auth.uid());
create policy assoc_editar on public.associados for insert to authenticated
  with check (public.pode_editar('associados') or public.pode_editar('importar') or public.pode_editar('filiacoes'));
create policy assoc_atualizar on public.associados for update to authenticated
  using (public.pode_editar('associados') or public.pode_editar('importar') or public.pode_editar('filiacoes'));
create policy assoc_excluir on public.associados for delete to authenticated using (public.pode_editar('associados'));

-- filiações: o site (anônimo) só envia; a equipe lê e decide
create policy fil_site on public.filiacoes for insert to anon, authenticated with check (status = 'recebida');
create policy fil_ler on public.filiacoes for select to authenticated using (public.pode_ver('filiacoes') or public.pode_ver('painel'));
create policy fil_editar on public.filiacoes for update to authenticated using (public.pode_editar('filiacoes'));

-- notícias: público vê as publicadas; equipe conforme o setor
create policy not_publico on public.noticias for select to anon, authenticated using (publicada and publicada_em <= now());
create policy not_equipe_ler on public.noticias for select to authenticated using (public.pode_ver('noticias') or public.pode_ver('painel'));
create policy not_equipe_editar on public.noticias for all to authenticated using (public.pode_editar('noticias')) with check (public.pode_editar('noticias'));

-- agenda
create policy ev_publico on public.eventos for select to anon, authenticated using (publico);
create policy ev_equipe_ler on public.eventos for select to authenticated using (public.pode_ver('agenda') or public.pode_ver('painel'));
create policy ev_equipe_editar on public.eventos for all to authenticated using (public.pode_editar('agenda')) with check (public.pode_editar('agenda'));

-- parceiros
create policy par_publico on public.parceiros for select to anon, authenticated using (ativo);
create policy par_equipe_ler on public.parceiros for select to authenticated using (public.pode_ver('parceiros') or public.pode_ver('painel'));
create policy par_equipe_editar on public.parceiros for all to authenticated using (public.pode_editar('parceiros')) with check (public.pode_editar('parceiros'));

-- ofícios
create policy of_ler on public.oficios for select to authenticated using (public.pode_ver('oficios') or public.pode_ver('painel'));
create policy of_editar on public.oficios for all to authenticated using (public.pode_editar('oficios')) with check (public.pode_editar('oficios'));

-- avisos: associados logados leem os avisos para associados
create policy av_associado on public.avisos for select to authenticated using (publico = 'associados' or public.e_equipe());
create policy av_editar on public.avisos for all to authenticated using (public.pode_editar('mensagens')) with check (public.pode_editar('mensagens'));

-- fale conosco
create policy ct_site on public.contatos_site for insert to anon, authenticated with check (not lida);
create policy ct_ler on public.contatos_site for select to authenticated using (public.pode_ver('contatos'));
create policy ct_editar on public.contatos_site for update to authenticated using (public.pode_editar('contatos'));

-- modelos de mensagem
create policy mod_ler on public.modelos for select to authenticated using (public.e_equipe());
create policy mod_editar on public.modelos for all to authenticated using (public.pode_editar('mensagens')) with check (public.pode_editar('mensagens'));

-- auditoria: só leitura, para quem vê Usuários e acessos
create policy aud_ler on public.auditoria for select to authenticated using (public.pode_ver('usuarios'));

grant usage on schema public to anon, authenticated;
grant select on public.noticias, public.eventos, public.parceiros to anon;
grant insert on public.filiacoes, public.contatos_site to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.validar_carteirinha(text) to anon, authenticated;
grant execute on function public.minha_conta() to authenticated;

-- ---------- arquivos ----------
-- "midia": fotos de notícias e logos de parceiros (público)
-- "documentos": fotos de identidade das filiações (PRIVADO, aberto só por link temporário)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midia', 'midia', true, 5242880, array['image/jpeg','image/png','image/webp']),
       ('documentos', 'documentos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy midia_ler on storage.objects for select to anon, authenticated using (bucket_id = 'midia');
create policy midia_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (public.pode_editar('noticias') or public.pode_editar('parceiros')));
create policy docs_enviar_site on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = 'filiacoes');
create policy docs_ler_equipe on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and public.pode_ver('filiacoes'));

-- ---------- modelos iniciais ----------
insert into public.modelos (tipo, nome, texto) values
 ('aniversario','Aniversário','Olá, {nome}! 🎉 A ASPRA-MS deseja a você um feliz aniversário, com muita saúde, paz e conquistas. Conte sempre com a gente! ASPRA somos todos nós.'),
 ('cobranca','Mensalidade em aberto','Olá, {nome}! Tudo bem? Aqui é a secretaria da ASPRA-MS. Identificamos a mensalidade de {mes} em aberto. Para manter seus benefícios (jurídico e parceiros), você pode pagar pelo Pix da associação. Qualquer dúvida, estamos à disposição.'),
 ('boas_vindas','Boas-vindas','Seja bem-vindo(a) à ASPRA-MS, {nome}! Sua filiação foi aprovada. Acesse a Área do Associado com seu CPF para ver a carteirinha digital e os parceiros. ASPRA somos todos nós.'),
 ('evento','Convite para evento','Olá, {nome}! A ASPRA-MS convida você para {evento}. Confirme sua presença respondendo esta mensagem.')
on conflict do nothing;

-- =====================================================================
-- PRIMEIRO ADMINISTRADOR (rode depois, trocando os dados):
--   1) publique a Edge Function supabase/functions/gerenciar-acesso;
--   2) insira o primeiro usuário e crie o login dele pelo painel do Supabase:
--      Authentication > Users > Add user: e-mail  CPF@login.asprams.com.br  e uma senha forte.
--   3) ligue o login ao cadastro:
-- insert into public.usuarios_equipe (nome, cpf, cargo, setor, admin, auth_user_id)
-- values ('Rodrigo Haynan Passos Amaral', 'SEUCPFSEMPONTOS', 'Diretor Jurídico', 'juridico', true,
--         (select id from auth.users where email = 'SEUCPFSEMPONTOS@login.asprams.com.br'));
-- =====================================================================
