-- =====================================================================
--  CVN Conversation : mise à jour n°5 — statut personnalisé et jeux
--  À coller dans Supabase > SQL Editor > New query > Run. Rien à modifier.
-- =====================================================================

-- Statut personnalisé (« Parti manger 🍔 ») et couleur de la pastille
alter table public.profiles add column if not exists status_text text not null default '';
alter table public.profiles add column if not exists status_color text;
alter table public.profiles drop constraint if exists profiles_status_text_check;
alter table public.profiles add constraint profiles_status_text_check check (char_length(status_text) <= 40);
alter table public.profiles drop constraint if exists profiles_status_color_check;
alter table public.profiles add constraint profiles_status_color_check check (status_color is null or status_color ~ '^#[0-9a-fA-F]{6}$');

-- Jeux (Morpion, Dames, Uno) : les coups passent par les signaux en direct
alter table public.signals drop constraint if exists signals_kind_check;
alter table public.signals add constraint signals_kind_check
  check (kind in ('typing','call-offer','call-answer','call-ice','call-end','call-decline','game'));
alter table public.signals drop constraint if exists signals_payload_size;
alter table public.signals add constraint signals_payload_size check (pg_column_size(payload) <= 65536);

select 'Mise à jour 5 installée ✅' as "CVN";
