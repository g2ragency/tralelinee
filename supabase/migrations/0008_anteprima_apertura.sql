-- Anteprima del video di apertura (Veronika, 03/12/2026): quando l'apertura
-- della pagina di un progetto è un video, l'immagine che si vede prima del
-- clic sul play. Facoltativa: vuota, si vede il primo fotogramma, che l'admin
-- crea da solo caricando il video. Come per il blocco Media, che ha già il
-- suo campo «Immagine di anteprima».
alter table public.projects add column if not exists hero_poster_path text;
