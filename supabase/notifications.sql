-- =====================================================================
--  CVN Conversation : notifications (messages, Wizz, appels)
--  À coller dans Supabase > SQL Editor > New query > Run,
--  APRÈS schema.sql. On peut le relancer sans risque.
--
--  ⚠️ Une seule ligne à vérifier : l'adresse de ton projet Supabase,
--     juste en dessous (la même que dans config.js).
-- =====================================================================
do $$
declare
  v_url text := 'https://kswexpexnkbnwdjbosjm.supabase.co';   -- ← ton adresse Supabase
  v_id uuid;
begin
  select id into v_id from vault.secrets where name = 'cvn_project_url';
  if v_id is null then perform vault.create_secret(v_url, 'cvn_project_url');
  else perform vault.update_secret(v_id, v_url); end if;

  -- Code secret partagé entre la base et la fonction d'envoi (créé une seule fois)
  if not exists (select 1 from vault.secrets where name = 'cvn_push_secret') then
    perform vault.create_secret(replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''), 'cvn_push_secret');
  end if;
end $$;

create extension if not exists pg_net with schema extensions;

-- ---------- Appareils qui reçoivent les notifications ----------
create table if not exists public.push_tokens (
  token      text primary key check (char_length(token) <= 4096),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  platform   text not null check (platform in ('android','web')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;  -- aucun accès direct : seulement via les fonctions ci-dessous

create or replace function public.register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_token is null or char_length(p_token) > 4096 or p_platform not in ('android','web') then
    raise exception 'invalid';
  end if;
  -- Un même téléphone peut changer de compte : le jeton suit la personne connectée
  insert into push_tokens (token, user_id, platform, updated_at) values (p_token, auth.uid(), p_platform, now())
  on conflict (token) do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end $$;

create or replace function public.unregister_push_token(p_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from push_tokens where token = p_token and user_id = auth.uid();
end $$;

revoke execute on function public.register_push_token(text, text), public.unregister_push_token(text) from anon, public;
grant execute on function public.register_push_token(text, text), public.unregister_push_token(text) to authenticated;

-- ---------- Envoi automatique à chaque message, Wizz ou appel ----------
create or replace function public.cvn_push_notify()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  v_tokens jsonb; v_name text; v_kind text; v_body text; v_url text; v_secret text;
begin
  if tg_table_name = 'signals' then
    if new.kind <> 'call-offer' then return null; end if;
    v_kind := 'call';
    v_body := case when coalesce((new.payload->>'video')::boolean, false) then 'vous appelle en vidéo' else 'vous appelle' end;
  else
    v_kind := case when new.kind = 'wizz' then 'wizz' else 'message' end;
    v_body := case new.kind
      when 'text' then left(new.body, 240)
      when 'wizz' then 'vous a envoyé un Wizz !'
      when 'gif'  then 'vous envoie un GIF'
      when 'wink' then 'vous envoie un clin d''œil'
      when 'file' then 'vous envoie un fichier'
      else '' end;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('token', token, 'platform', platform)), '[]'::jsonb)
    into v_tokens from push_tokens where user_id = new.recipient;
  if jsonb_array_length(v_tokens) = 0 then return null; end if;

  select pseudo into v_name from profiles where id = new.sender;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'cvn_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cvn_push_secret';
  if v_url is null or v_secret is null then return null; end if;

  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/notify',
    body := jsonb_build_object('tokens', v_tokens, 'data', jsonb_build_object(
      'type', v_kind, 'sender', new.sender::text, 'name', coalesce(v_name, 'CVN'), 'body', v_body, 'id', new.id::text)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cvn-secret', v_secret),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  return null;  -- une notification ratée ne doit jamais bloquer un message
end $$;

drop trigger if exists messages_push on public.messages;
create trigger messages_push after insert on public.messages
  for each row execute function public.cvn_push_notify();

drop trigger if exists signals_push on public.signals;
create trigger signals_push after insert on public.signals
  for each row when (new.kind = 'call-offer') execute function public.cvn_push_notify();

-- ---------- À copier dans la fonction d'envoi (étape suivante du guide) ----------
select decrypted_secret as "CVN_PUSH_SECRET : copie cette valeur"
from vault.decrypted_secrets where name = 'cvn_push_secret';
