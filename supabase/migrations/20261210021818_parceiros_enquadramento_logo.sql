alter table public.parceiros
  add column if not exists logo_zoom numeric not null default 1 check (logo_zoom between 0.5 and 3),
  add column if not exists logo_x integer not null default 0 check (logo_x between -50 and 50),
  add column if not exists logo_y integer not null default 0 check (logo_y between -50 and 50);
