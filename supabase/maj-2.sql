-- =====================================================================
--  CVN Conversation : mise à jour n°2
--  À coller dans Supabase > SQL Editor > New query > Run (une seule fois suffit).
-- =====================================================================

-- Photo de profil : l'envoi demandait aussi le droit de « lire » les photos
drop policy if exists "photo : lecture" on storage.objects;
create policy "photo : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

-- Les photos de téléphone peuvent dépasser 2 Mo : l'app les réduit, mais on laisse de la marge
update storage.buckets set file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif']
where id = 'avatars';

-- Pseudo : jusqu'à 100 caractères, et styles par lettre (gras, italique, souligné…)
alter table public.profiles drop constraint if exists profiles_pseudo_check;
alter table public.profiles add constraint profiles_pseudo_check check (char_length(pseudo) between 1 and 100);
alter table public.profiles add column if not exists pseudo_fx jsonb not null default '[]'::jsonb;

-- « Ce que j'écoute » : un peu plus de place pour artiste + titre
alter table public.profiles drop constraint if exists profiles_music_check;
alter table public.profiles add constraint profiles_music_check check (char_length(music) <= 160);
