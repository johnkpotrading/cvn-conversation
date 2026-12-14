-- =====================================================================
--  CVN Conversation : mise à jour n°3 — « Ce que j'écoute » automatique
--  Spotify, Deezer, lecteur du téléphone… passent par ListenBrainz
--  (gratuit, sans clé API). La base demande à ListenBrainz toutes les
--  30 secondes ce que chacun écoute en ce moment.
--
--  À coller dans Supabase > SQL Editor > New query > Run.
--  Rien à modifier. On peut le relancer sans risque.
-- =====================================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Pseudo ListenBrainz (vide = musique écrite à la main, comme avant)
alter table public.profiles add column if not exists listenbrainz_user text;
alter table public.profiles drop constraint if exists profiles_listenbrainz_check;
alter table public.profiles add constraint profiles_listenbrainz_check
  check (listenbrainz_user is null or listenbrainz_user ~ '^[A-Za-z0-9_. -]{1,64}$');

-- Demandes en cours auprès de ListenBrainz (interne, invisible depuis l'app)
create table if not exists public.cvn_music_jobs (
  req_id     bigint primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.cvn_music_jobs enable row level security;
revoke all on public.cvn_music_jobs from anon, authenticated;

create or replace function public.cvn_music_tick()
returns void language plpgsql security definer set search_path = public, extensions as $$
declare
  r record;
  v_listen jsonb;
  v_artist text;
  v_title text;
  v_music text;
begin
  -- 1. Lire les réponses arrivées depuis le dernier passage
  for r in
    select j.req_id, j.user_id, h.status_code, h.content
    from cvn_music_jobs j join net._http_response h on h.id = j.req_id
  loop
    begin
      if r.status_code in (200, 404) then
        v_music := '';
        if r.status_code = 200 then
          v_listen := (r.content::jsonb) -> 'payload' -> 'listens' -> 0;
          if v_listen is not null then
            v_artist := btrim(coalesce(v_listen -> 'track_metadata' ->> 'artist_name', ''));
            v_title := btrim(coalesce(v_listen -> 'track_metadata' ->> 'track_name', ''));
            v_music := left(case when v_artist = '' then v_title when v_title = '' then v_artist
                                 else v_artist || ' – ' || v_title end, 160);
          end if;
        end if;
        update profiles set music = v_music
          where id = r.user_id and listenbrainz_user is not null and music is distinct from v_music;
      end if;
    exception when others then null;   -- une réponse illisible ne bloque pas les autres
    end;
    delete from cvn_music_jobs where req_id = r.req_id;
  end loop;
  delete from cvn_music_jobs where created_at < now() - interval '5 minutes';

  -- 2. Nouvelles demandes pour chaque personne qui a relié son compte ListenBrainz
  for r in
    select p.id, p.listenbrainz_user from profiles p
    where p.listenbrainz_user is not null
      and not exists (select 1 from cvn_music_jobs j where j.user_id = p.id)
  loop
    insert into cvn_music_jobs (req_id, user_id) values (
      net.http_get(
        url := 'https://api.listenbrainz.org/1/user/' || replace(r.listenbrainz_user, ' ', '%20') || '/playing-now',
        headers := jsonb_build_object('User-Agent', 'CVN-Conversation/1.0'),
        timeout_milliseconds := 8000),
      r.id);
  end loop;
end $$;
revoke all on function public.cvn_music_tick() from public, anon, authenticated;

-- Toutes les 30 secondes
select cron.unschedule(jobid) from cron.job where jobname = 'cvn-musique';
select cron.schedule('cvn-musique', '30 seconds', 'select public.cvn_music_tick()');

select 'Musique en direct activée ✅' as "CVN";
