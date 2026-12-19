-- Ajustes pedidos em 14/12: indicação por diretor, fichas em PDF, desfiliação,
-- agenda do Presidente pela Secretaria, alojamento, LGPD e direito de imagem na filiação.

-- 1) Associados: quem indicou, ficha de filiação e desfiliação
alter table public.associados
  add column if not exists indicado_por text,
  add column if not exists ficha_filiacao text,
  add column if not exists desfiliado_em date,
  add column if not exists motivo_desfiliacao text,
  add column if not exists ficha_desfiliacao text;

-- 2) Filiações: indicação, LGPD e direito de imagem
alter table public.filiacoes
  add column if not exists indicado_por text,
  add column if not exists aceite_lgpd boolean not null default false,
  add column if not exists autoriza_imagem boolean;

create or replace function public.registrar_filiacao_evidencia() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  base text := 'Ao Presidente da ASPRA-MS: Eu, abaixo qualificado, requeiro minha inclusão e a dos dependentes informados no quadro de sócios da Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul – ASPRA-MS. Comprometo-me a cumprir as normas estatutárias e regimentais, sob pena das sanções nelas previstas. Autorizo o desconto em minha folha de pagamento dos valores referentes à mensalidade, nos termos das normas estatutárias, e autorizo a associação a representar-me judicial e extrajudicialmente nas causas de interesse individual e coletivo, observados os requisitos legais aplicáveis. Declaro que sou o próprio requerente e que as informações fornecidas são verdadeiras. Estou ciente de que os dados, o documento funcional e a assinatura serão tratados para análise, formalização e gestão da filiação e que o pedido depende de conferência e aprovação da ASPRA-MS.';
  lgpd text := ' Proteção de dados (Lei 13.709/2018 – LGPD): autorizo o tratamento dos meus dados pessoais e dos meus dependentes pela ASPRA-MS para a filiação, a gestão do quadro social, a cobrança da mensalidade, a representação e a concessão de benefícios e convênios, com compartilhamento apenas com o órgão consignante e os parceiros necessários a esses fins. Posso pedir acesso, correção ou eliminação dos dados, nos limites legais, pelos canais da associação.';
begin
  if TG_OP = 'INSERT' then
    new.criado_em := now();
    new.assinado_em := case when new.termo_versao in ('aspra-filiacao-v1','aspra-filiacao-v2') and new.aceite_estatuto and nullif(new.assinatura_foto,'') is not null then now() else null end;
    new.identidade_conferida := false;
    new.conferido_em := null;
    new.conferido_por := null;
    if new.termo_versao = 'aspra-filiacao-v1' then
      new.termo_texto := base;
      new.forma_pagamento := 'econsig';
    elsif new.termo_versao = 'aspra-filiacao-v2' then
      new.termo_texto := base || lgpd || case when new.autoriza_imagem then
        ' Direito de imagem: AUTORIZO, de forma gratuita, o uso da minha imagem e voz em fotos e vídeos de eventos e ações da ASPRA-MS, no site, redes sociais e materiais institucionais, sem fins comerciais, podendo revogar a qualquer momento.'
        else ' Direito de imagem: NÃO autorizo o uso da minha imagem em materiais da ASPRA-MS.' end;
      new.forma_pagamento := 'econsig';
    end if;
  else
    if new.identidade_conferida and not old.identidade_conferida then
      new.conferido_em := now();
      new.conferido_por := auth.uid();
    else
      new.conferido_em := old.conferido_em;
      new.conferido_por := old.conferido_por;
    end if;
    new.assinado_em := old.assinado_em;
    new.termo_texto := old.termo_texto;
    new.termo_versao := old.termo_versao;
    new.assinatura_foto := old.assinatura_foto;
    new.aceite_lgpd := old.aceite_lgpd;
    new.autoriza_imagem := old.autoriza_imagem;
    if new.status = 'aprovada' and old.status <> 'aprovada' and not new.identidade_conferida then
      raise exception 'Confirme a identidade do requerente antes de aprovar.';
    end if;
  end if;
  return new;
end $$;

alter policy fil_site on public.filiacoes with check (
  status = 'recebida' and forma_pagamento = 'econsig' and aceite_estatuto
  and (termo_versao = 'aspra-filiacao-v1' or (termo_versao = 'aspra-filiacao-v2' and aceite_lgpd and autoriza_imagem is not null))
  and assinado_em is not null
  and assinatura_foto ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$'
  and (documento_foto is null or (documento_foto ~ '^filiacoes/[A-Za-z0-9-]+[.](jpg|pdf)$' and documento_foto <> assinatura_foto))
  and (documento_verso is null or (documento_foto is not null and documento_foto ~ '[.]jpg$' and documento_verso ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$' and documento_verso <> documento_foto and documento_verso <> assinatura_foto))
  and not identidade_conferida
  and cpf ~ '^[0-9]{11}$'
  and length(trim(coalesce(matricula,''))) > 0
  and length(trim(coalesce(nome,''))) > 0
);

-- 3) Fichas em PDF (filiação em papel e desfiliação) no bucket privado "documentos", pasta "fichas"
drop policy if exists doc_fichas_enviar on storage.objects;
create policy doc_fichas_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and (storage.foldername(name))[1] = 'fichas' and public.pode_editar('associados'));
drop policy if exists doc_fichas_ler on storage.objects;
create policy doc_fichas_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (storage.foldername(name))[1] = 'fichas' and public.pode_ver('associados'));

-- 4) Agenda do Presidente: a Secretaria vê e registra compromissos na agenda da Presidência
drop policy if exists agenda_setorial_ler on public.agenda_setorial;
create policy agenda_setorial_ler on public.agenda_setorial for select to authenticated using (
 (select (public.eu_equipe()).id) is not null and (
 autor_id=(select (public.eu_equipe()).id) or
 (setor='presidencia' and (public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('secretaria'))) or
 (visibilidade='diretoria' and ((select (public.eu_equipe()).admin) or (select (public.eu_equipe()).setor) in ('presidencia','vice','financeiro','administrativo','comunicacao','juridico','eventos','mulheres'))) or
 (visibilidade='selecionados' and (select (public.eu_equipe()).id)=any(destinatarios))
 ));
drop policy if exists agenda_setorial_criar on public.agenda_setorial;
create policy agenda_setorial_criar on public.agenda_setorial for insert to authenticated with check (
 autor_id=(select (public.eu_equipe()).id) and (
 setor=(select (public.eu_equipe()).setor) or
 (setor='presidencia' and public.equipe_tem_setor('secretaria'))));
drop policy if exists agenda_setorial_editar on public.agenda_setorial;
create policy agenda_setorial_editar on public.agenda_setorial for update to authenticated
 using (autor_id=(select (public.eu_equipe()).id) or (setor='presidencia' and (public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('secretaria'))))
 with check (setor=(select (public.eu_equipe()).setor) or (setor='presidencia' and (public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('secretaria'))));

-- 5) Alojamento (Administrativo e Secretaria)
alter table public.crm_operacoes drop constraint if exists crm_operacoes_ferramenta_check;
alter table public.crm_operacoes add constraint crm_operacoes_ferramenta_check check (ferramenta in ('patrimonio','protocolos','projetos_sociais','acoes_mulheres','relatorio_juridico','editorial','deliberacoes','delegacoes','fiscalizacao','fass_programas','consultas','regional','sessoes_recursos','alojamento'));
create or replace function public.crm_pode_operar(f text) returns boolean language sql stable set search_path='' as $$
select coalesce((public.eu_equipe()).admin or case f
when 'deliberacoes' then public.equipe_tem_setor('presidencia')
when 'delegacoes' then public.equipe_tem_setor('presidencia') or public.equipe_tem_setor('vice')
when 'patrimonio' then public.equipe_tem_setor('administrativo')
when 'protocolos' then public.equipe_tem_setor('administrativo') or public.equipe_tem_setor('secretaria')
when 'alojamento' then public.equipe_tem_setor('administrativo') or public.equipe_tem_setor('secretaria')
when 'projetos_sociais' then public.equipe_tem_setor('eventos')
when 'acoes_mulheres' then public.equipe_tem_setor('mulheres')
when 'relatorio_juridico' then public.equipe_tem_setor('juridico')
when 'editorial' then public.equipe_tem_setor('comunicacao')
when 'fiscalizacao' then public.equipe_tem_setor('conselho_fiscal')
when 'fass_programas' then public.equipe_tem_setor('fass')
when 'consultas' then public.equipe_tem_setor('conselho_consultivo')
when 'regional' then public.equipe_tem_setor('regionais')
when 'sessoes_recursos' then public.equipe_tem_setor('conselho_recursos')
else false end,false)
$$;
