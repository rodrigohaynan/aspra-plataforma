-- Óticas + Visão aparecia duas vezes no site: o cadastro antigo "Óticas + Visão e lojas
-- participantes" (com imagem e endereços) e uma cópia "Óticas + Visão" criada pela migração
-- 20261210214500, que só comparava o nome exato. Junta os dois no cadastro completo.
update public.parceiros
   set nome = 'Óticas + Visão', cidade = coalesce(cidade, 'Campo Grande'), desconto = '30% de desconto', atualizado_em = now()
 where nome = 'Óticas + Visão e lojas participantes';

delete from public.parceiros c
 where c.nome = 'Óticas + Visão' and c.logo is null
   and exists (select 1 from public.parceiros o where o.nome = 'Óticas + Visão' and o.id <> c.id and o.logo is not null);

-- Impede dois parceiros ATIVOS com o mesmo nome (maiúsculas e espaços não contam).
create unique index if not exists parceiros_nome_ativo_unico
  on public.parceiros (lower(btrim(nome))) where ativo;
