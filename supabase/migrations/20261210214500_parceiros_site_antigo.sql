-- Parceiros já divulgados no site antigo (asprams.com.br). Insere só os que ainda não existem (pelo nome).
insert into public.parceiros (nome, categoria, desconto, descricao, cidade, telefone, site, ativo)
select v.nome, v.categoria, v.desconto, v.descricao, v.cidade, v.telefone, v.site, true from (values
  ('Clínica Odontológica Nacional', 'Saúde', 'Até 50% em procedimentos', 'Limpeza e avaliação gratuitas, com mais de 30 dentistas. Av. Mato Grosso, 2630, esquina com a Rua Sergipe.', 'Campo Grande', null, null),
  ('A Martinica Trajes de Festa', 'Moda', '20% no Pix', 'Vestidos do PP ao Plus Size e ternos, inclusive aluguel. 10% em vestidos e ternos pretos em até 3x. Rua Cassilândia, 310, Autonomista.', 'Campo Grande', '67991299373', null),
  ('A Minha Lavanderia', 'Serviços', '15% de desconto', '15% nas demais peças e 14% em capas de incêndio. Rua Rui Barbosa, 4705, Monte Castelo.', 'Campo Grande', null, null),
  ('Maranatha Pet Shop', 'Pet', '10% em serviços', '10% em serviços, medicamentos e acessórios e 5% em toda a linha de rações. 7 lojas em Campo Grande.', 'Campo Grande', '6722000022', 'maranathapetshop.com.br'),
  ('Escola Amarelinha e Colégio Yellow', 'Educação', 'Até 45% na mensalidade', 'Isenção de matrícula, de taxa de almoço no integral e da lista de material. Do Maternal ao 5º ano.', 'Campo Grande', null, null),
  ('Barbearia A Banca', 'Beleza', '15% de desconto', 'Corte, barba e estilo em todas as unidades de MS, incluindo Shopping Norte Sul, Shopping Campo Grande e Comper.', 'Campo Grande', null, null),
  ('Óticas + Visão', 'Saúde', '30% de desconto', 'Vale também na Ótica Margarida, Ótica Nova Visão, Ótica Noroeste e Ótica Mais Nova Visão.', 'Campo Grande', null, null)
) as v(nome, categoria, desconto, descricao, cidade, telefone, site)
-- Compara também nomes contidos um no outro (ex.: "Óticas + Visão e lojas participantes").
where not exists (select 1 from public.parceiros p where lower(p.nome) like '%' || lower(v.nome) || '%' or lower(v.nome) like '%' || lower(p.nome) || '%');
