alter table public.filiacoes
  add column if not exists rg text,
  add column if not exists estado_civil text,
  add column if not exists escolaridade text,
  add column if not exists area_formacao text,
  add column if not exists nome_guerra text,
  add column if not exists bairro text,
  add column if not exists numero_endereco text,
  add column if not exists cep text,
  add column if not exists telefone_alternativo text,
  add column if not exists dependentes jsonb,
  add column if not exists assinatura_foto text,
  add column if not exists termo_versao text,
  add column if not exists termo_texto text,
  add column if not exists assinado_em timestamptz,
  add column if not exists identidade_conferida boolean not null default false,
  add column if not exists conferido_em timestamptz,
  add column if not exists conferido_por uuid;
create or replace function public.registrar_filiacao_evidencia() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    new.criado_em := now();
    new.assinado_em := case when new.termo_versao = 'aspra-filiacao-v1' and new.aceite_estatuto and nullif(new.assinatura_foto,'') is not null then now() else null end;
    new.identidade_conferida := false;
    new.conferido_em := null;
    new.conferido_por := null;
    if new.termo_versao = 'aspra-filiacao-v1' then
      new.termo_texto := 'Ao Presidente da ASPRA-MS: Eu, abaixo qualificado, requeiro minha inclusão e a dos dependentes informados no quadro de sócios da Associação de Praças da Polícia Militar e do Corpo de Bombeiros Militar de Mato Grosso do Sul – ASPRA-MS. Comprometo-me a cumprir as normas estatutárias e regimentais, sob pena das sanções nelas previstas. Autorizo o desconto em minha folha de pagamento dos valores referentes à mensalidade, nos termos das normas estatutárias, e autorizo a associação a representar-me judicial e extrajudicialmente nas causas de interesse individual e coletivo, observados os requisitos legais aplicáveis. Declaro que sou o próprio requerente e que as informações fornecidas são verdadeiras. Estou ciente de que os dados, o documento funcional e a assinatura serão tratados para análise, formalização e gestão da filiação e que o pedido depende de conferência e aprovação da ASPRA-MS.';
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
    if new.status = 'aprovada' and old.status <> 'aprovada' and not new.identidade_conferida then
      raise exception 'Confirme a identidade do requerente antes de aprovar.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists registrar_filiacao_evidencia on public.filiacoes;
create trigger registrar_filiacao_evidencia before insert or update on public.filiacoes for each row execute function public.registrar_filiacao_evidencia();
