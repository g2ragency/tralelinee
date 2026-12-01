-- Chiusura dei case study (richiesta di Veronika, 01/12/2026): il riquadro
-- grigio in fondo alla pagina diventa tre riquadri affiancati per i video,
-- il blocco «Tre video affiancati» (kind 'video-tre').
--
-- Si converte solo il blocco Media che sta in FONDO a un case study ed è
-- ancora VUOTO: niente immagine, niente video caricato, niente link. Un
-- blocco Media con un contenuto resta com'è, e i progetti portfolio non
-- vengono toccati. Rilanciarla non fa danni: al secondo giro non trova più
-- niente da convertire.

update public.project_sections s
set kind = 'video-tre',
    content = '{}'::jsonb,
    updated_at = now()
from public.projects p
where p.id = s.project_id
  and p.category = 'case_study'
  and s.kind = 'media'
  and coalesce(s.content ->> 'immagine', '') = ''
  and coalesce(s.content ->> 'video', '') = ''
  and coalesce(s.content ->> 'embed', '') = ''
  and s.position = (
    select max(x.position)
    from public.project_sections x
    where x.project_id = s.project_id
  )
returning p.title, s.id;
