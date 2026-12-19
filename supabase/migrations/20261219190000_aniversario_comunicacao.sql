-- Arte de aniversário: layout definido pela Comunicação; Secretaria envia pelo WhatsApp Web.
alter table public.modelos add column if not exists arte jsonb not null default '{}'::jsonb
  check (jsonb_typeof(arte) = 'object' and octet_length(arte::text) <= 4000);

drop policy if exists mod_aniversario_comunicacao on public.modelos;
create policy mod_aniversario_comunicacao on public.modelos for all to authenticated
  using (tipo = 'aniversario' and public.equipe_tem_setor('comunicacao'))
  with check (tipo = 'aniversario' and public.equipe_tem_setor('comunicacao'));

drop policy if exists midia_mensagens_comunicacao on storage.objects;
create policy midia_mensagens_comunicacao on storage.objects for insert to authenticated
  with check (bucket_id = 'midia' and (storage.foldername(name))[1] = 'mensagens' and public.equipe_tem_setor('comunicacao'));
