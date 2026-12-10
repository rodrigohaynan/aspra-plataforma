alter table public.demandas_setoriais
 add column if not exists competencia date check(competencia is null or extract(day from competencia)=1),
 add column if not exists referencia_documental text not null default '' check(char_length(referencia_documental)<=300),
 add column if not exists resultado text not null default '' check(char_length(resultado)<=3000);
