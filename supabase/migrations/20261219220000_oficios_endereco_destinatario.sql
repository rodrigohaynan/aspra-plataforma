-- Endereço do órgão destinatário no ofício (aparece abaixo do cargo).
alter table public.oficios add column if not exists endereco_destinatario text;
