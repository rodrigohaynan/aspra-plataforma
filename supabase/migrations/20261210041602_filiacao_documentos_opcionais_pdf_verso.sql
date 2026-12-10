alter table public.filiacoes add column if not exists documento_verso text;

update storage.buckets
set allowed_mime_types = array_append(allowed_mime_types, 'application/pdf')
where id = 'documentos' and not ('application/pdf' = any(allowed_mime_types));

alter policy fil_site on public.filiacoes with check (
  status = 'recebida' and forma_pagamento = 'econsig' and aceite_estatuto
  and termo_versao = 'aspra-filiacao-v1'
  and assinado_em is not null
  and assinatura_foto ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$'
  and (documento_foto is null or (documento_foto ~ '^filiacoes/[A-Za-z0-9-]+[.](jpg|pdf)$' and documento_foto <> assinatura_foto))
  and (documento_verso is null or (documento_foto is not null and documento_foto ~ '[.]jpg$' and documento_verso ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$' and documento_verso <> documento_foto and documento_verso <> assinatura_foto))
  and not identidade_conferida
  and cpf ~ '^[0-9]{11}$'
  and length(trim(coalesce(matricula,''))) > 0
  and length(trim(coalesce(nome,''))) > 0
);
