-- =====================================================================
--  CVN Conversation : mise à jour n°4 — police d'écriture du pseudo
--  À coller dans Supabase > SQL Editor > New query > Run. Rien à modifier.
-- =====================================================================
alter table public.profiles add column if not exists pseudo_font smallint not null default 0;
alter table public.profiles drop constraint if exists profiles_pseudo_font_check;
alter table public.profiles add constraint profiles_pseudo_font_check check (pseudo_font between 0 and 63);

select 'Mise à jour 4 installée ✅' as "CVN";
