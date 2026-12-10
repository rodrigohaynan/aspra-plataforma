alter policy fil_site on public.filiacoes with check (
  status = 'recebida' and forma_pagamento = 'econsig' and aceite_estatuto
  and termo_versao = 'aspra-filiacao-v1'
  and assinado_em is not null
  and documento_foto ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$'
  and assinatura_foto ~ '^filiacoes/[A-Za-z0-9-]+[.]jpg$'
  and documento_foto <> assinatura_foto
  and not identidade_conferida
  and cpf ~ '^[0-9]{11}$'
  and length(trim(coalesce(matricula,''))) > 0
  and length(trim(coalesce(nome,''))) > 0
);
