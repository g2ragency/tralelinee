-- Homepage modificabile dall'area riservata (Veronika, 04/12/2026). Per ora
-- solo il video della hero: quello per computer e, facoltativa, una versione
-- più leggera per i telefoni. Vuoti, la home mostra lo showreel che sta nel
-- sito (public/video), come prima di questa migrazione.
--
-- I valori sono percorsi del bucket privato «portfolio-media», come le
-- copertine dei progetti: la home li firma lato server a ogni apertura.
--
-- Una riga sola: la chiave vale sempre «true» e il vincolo ne impedisce
-- una seconda. La crea questa migrazione; l'admin la aggiorna soltanto.

create table if not exists public.home_settings (
  id                     boolean primary key default true check (id),
  hero_video_path        text,
  hero_video_mobile_path text,
  updated_at             timestamptz not null default now()
);

insert into public.home_settings (id) values (true) on conflict (id) do nothing;

drop trigger if exists home_settings_touch on public.home_settings;
create trigger home_settings_touch
  before update on public.home_settings
  for each row execute function public.touch_updated_at();

-- La home è pubblica: la legge chiunque, anche senza account. Scrive solo il
-- super admin, e solo aggiornando la riga che c'è: niente insert né delete.
revoke all on public.home_settings from anon, authenticated;
grant select on public.home_settings to anon, authenticated;
grant update on public.home_settings to authenticated;

alter table public.home_settings enable row level security;

drop policy if exists "home: lettura pubblica" on public.home_settings;
create policy "home: lettura pubblica" on public.home_settings
  for select using (true);

drop policy if exists "home: modifica solo admin" on public.home_settings;
create policy "home: modifica solo admin" on public.home_settings
  for update using (public.is_super_admin())
  with check (public.is_super_admin());
