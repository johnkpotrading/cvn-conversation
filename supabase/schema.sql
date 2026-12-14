-- =====================================================================
--  CVN Conversation : base de données Supabase
--  À coller en entier dans Supabase > SQL Editor > New query > Run.
--  On peut le relancer sans risque : il ne supprime aucune donnée.
-- =====================================================================

-- ---------- Profils ----------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  pseudo        text not null check (char_length(pseudo) between 1 and 100),
  pseudo_fx     jsonb not null default '[]'::jsonb,
  pseudo_font   smallint not null default 0 check (pseudo_font between 0 and 63),
  pseudo_colors jsonb not null default '[]'::jsonb,
  psm           text not null default '' check (char_length(psm) <= 60),
  music         text not null default '' check (char_length(music) <= 160),
  listenbrainz_user text check (listenbrainz_user is null or listenbrainz_user ~ '^[A-Za-z0-9_. -]{1,64}$'),
  status        text not null default 'online' check (status in ('online','busy','away','invisible')),
  status_text   text not null default '' check (char_length(status_text) <= 40),
  status_color  text check (status_color is null or status_color ~ '^#[0-9a-fA-F]{6}$'),
  avatar_url    text,
  accept_wizz   boolean not null default true,
  last_seen     timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

-- Profil créé automatiquement à l'inscription (le pseudo vient du formulaire)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, pseudo)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'pseudo'), ''), split_part(new.email, '@', 1)), 100))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Contacts ----------
-- Une ligne par sens : owner voit contact avec un état.
--   requested = j'ai envoyé une demande ; incoming = j'ai reçu une demande
--   accepted  = amis ; blocked = j'ai bloqué cette personne
create table if not exists public.contacts (
  owner      uuid not null references public.profiles(id) on delete cascade,
  contact    uuid not null references public.profiles(id) on delete cascade,
  state      text not null check (state in ('requested','incoming','accepted','blocked')),
  created_at timestamptz not null default now(),
  primary key (owner, contact),
  check (owner <> contact)
);

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from contacts where owner = a and contact = b and state = 'accepted')
     and exists (select 1 from contacts where owner = b and contact = a and state = 'accepted');
$$;

-- Recherche exacte par e-mail ou pseudo (pas de liste de tous les inscrits)
create or replace function public.find_user(q text)
returns table (id uuid, pseudo text, pseudo_colors jsonb, avatar_url text)
language sql stable security definer set search_path = public as $$
  select p.id, p.pseudo, p.pseudo_colors, p.avatar_url
  from profiles p join auth.users u on u.id = p.id
  where p.id <> auth.uid()
    and (lower(u.email) = lower(trim(q)) or lower(p.pseudo) = lower(trim(q)))
    and not exists (select 1 from contacts c where c.owner = p.id and c.contact = auth.uid() and c.state = 'blocked')
  limit 5;
$$;

create or replace function public.request_contact(target uuid)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null or target is null or target = me then raise exception 'invalid'; end if;
  -- Si la personne m'a bloqué, on ne dit rien
  if exists (select 1 from contacts where owner = target and contact = me and state = 'blocked') then return 'requested'; end if;
  -- Elle m'avait déjà demandé : on devient amis tout de suite
  if exists (select 1 from contacts where owner = me and contact = target and state = 'incoming') then
    update contacts set state = 'accepted' where (owner = me and contact = target) or (owner = target and contact = me);
    return 'accepted';
  end if;
  if exists (select 1 from contacts where owner = me and contact = target and state = 'accepted') then return 'accepted'; end if;
  insert into contacts (owner, contact, state) values (me, target, 'requested')
    on conflict (owner, contact) do update set state = 'requested';
  insert into contacts (owner, contact, state) values (target, me, 'incoming')
    on conflict (owner, contact) do nothing;
  return 'requested';
end $$;

create or replace function public.respond_contact(other uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from contacts where owner = me and contact = other and state = 'incoming') then return; end if;
  if accept then
    update contacts set state = 'accepted' where (owner = me and contact = other) or (owner = other and contact = me);
  else
    delete from contacts where (owner = me and contact = other) or (owner = other and contact = me and state = 'requested');
  end if;
end $$;

create or replace function public.remove_contact(other uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from contacts where owner = me and contact = other;
  delete from contacts where owner = other and contact = me and state <> 'blocked';
end $$;

create or replace function public.block_contact(other uuid)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if other = me then return; end if;
  insert into contacts (owner, contact, state) values (me, other, 'blocked')
    on conflict (owner, contact) do update set state = 'blocked';
  delete from contacts where owner = other and contact = me and state <> 'blocked';
end $$;

create or replace function public.unblock_contact(other uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from contacts where owner = auth.uid() and contact = other and state = 'blocked';
end $$;

-- ---------- Messages ----------
create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  sender     uuid not null references public.profiles(id) on delete cascade,
  recipient  uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('text','wizz','wink','gif','file')),
  body       text not null default '' check (char_length(body) <= 4000),
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists messages_pair_idx on public.messages (least(sender, recipient), greatest(sender, recipient), created_at desc);
create index if not exists messages_recipient_idx on public.messages (recipient, created_at desc);

-- Anti-spam des Wizz : 1 Wizz toutes les 10 secondes par ami, et respect du réglage « Recevoir les Wizz »
create or replace function public.check_wizz()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'wizz' then
    if exists (select 1 from profiles where id = new.recipient and accept_wizz = false) then
      raise exception 'wizz_disabled';
    end if;
    if exists (select 1 from messages where sender = new.sender and recipient = new.recipient
               and kind = 'wizz' and created_at > now() - interval '10 seconds') then
      raise exception 'wizz_too_soon';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists messages_check_wizz on public.messages;
create trigger messages_check_wizz before insert on public.messages
  for each row execute function public.check_wizz();

-- ---------- Signaux (appels vidéo, « est en train d'écrire ») ----------
create table if not exists public.signals (
  id         bigint generated always as identity primary key,
  sender     uuid not null references public.profiles(id) on delete cascade,
  recipient  uuid not null references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('typing','call-offer','call-answer','call-ice','call-end','call-decline','game')),
  payload    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists signals_recipient_idx on public.signals (recipient, created_at);

-- ---------- Signalements ----------
create table if not exists public.reports (
  id         bigint generated always as identity primary key,
  reporter   uuid not null references public.profiles(id) on delete cascade,
  target     uuid not null references public.profiles(id) on delete cascade,
  message_id bigint references public.messages(id) on delete set null,
  reason     text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now()
);

-- ---------- Sécurité (Row Level Security) ----------
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.messages enable row level security;
alter table public.signals  enable row level security;
alter table public.reports  enable row level security;

drop policy if exists "profil lisible par moi et mes contacts" on public.profiles;
create policy "profil lisible par moi et mes contacts" on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.contacts c where c.owner = auth.uid() and c.contact = profiles.id));

drop policy if exists "je modifie mon profil" on public.profiles;
create policy "je modifie mon profil" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "je vois mes contacts" on public.contacts;
create policy "je vois mes contacts" on public.contacts for select to authenticated
  using (owner = auth.uid());

drop policy if exists "je lis mes messages" on public.messages;
create policy "je lis mes messages" on public.messages for select to authenticated
  using (sender = auth.uid() or recipient = auth.uid());

drop policy if exists "j'écris à mes amis" on public.messages;
create policy "j'écris à mes amis" on public.messages for insert to authenticated
  with check (sender = auth.uid() and public.are_friends(sender, recipient));

drop policy if exists "je lis mes signaux" on public.signals;
create policy "je lis mes signaux" on public.signals for select to authenticated
  using (recipient = auth.uid() or sender = auth.uid());

drop policy if exists "j'envoie des signaux à mes amis" on public.signals;
create policy "j'envoie des signaux à mes amis" on public.signals for insert to authenticated
  with check (sender = auth.uid() and public.are_friends(sender, recipient));

drop policy if exists "je supprime mes signaux reçus" on public.signals;
create policy "je supprime mes signaux reçus" on public.signals for delete to authenticated
  using (recipient = auth.uid() or sender = auth.uid());

drop policy if exists "je fais un signalement" on public.reports;
create policy "je fais un signalement" on public.reports for insert to authenticated
  with check (reporter = auth.uid());

-- Fonctions appelables par les utilisateurs connectés uniquement
revoke execute on function public.find_user(text), public.request_contact(uuid), public.respond_contact(uuid, boolean),
  public.remove_contact(uuid), public.block_contact(uuid), public.unblock_contact(uuid), public.are_friends(uuid, uuid) from anon, public;
grant execute on function public.find_user(text), public.request_contact(uuid), public.respond_contact(uuid, boolean),
  public.remove_contact(uuid), public.block_contact(uuid), public.unblock_contact(uuid), public.are_friends(uuid, uuid) to authenticated;

-- Ménage automatique des vieux signaux (appelé à chaque nouveau signal)
create or replace function public.cleanup_signals()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from signals where created_at < now() - interval '10 minutes';
  return null;
end $$;
drop trigger if exists signals_cleanup on public.signals;
create trigger signals_cleanup after insert on public.signals
  for each statement execute function public.cleanup_signals();

-- ---------- Temps réel ----------
do $$
declare t text;
begin
  foreach t in array array['messages','signals','profiles','contacts'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Photos de profil ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists "photo : lecture" on storage.objects;
create policy "photo : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'avatars');

drop policy if exists "photo : j'envoie la mienne" on storage.objects;
create policy "photo : j'envoie la mienne" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photo : je remplace la mienne" on storage.objects;
create policy "photo : je remplace la mienne" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "photo : je supprime la mienne" on storage.objects;
create policy "photo : je supprime la mienne" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Fichiers et images envoyés en conversation ----------
-- Chemin : <expéditeur>/<destinataire>/<nom>. Seuls ces deux personnes peuvent les lire.
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "fichiers : j'envoie à mes amis" on storage.objects;
create policy "fichiers : j'envoie à mes amis" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text
              and public.are_friends(auth.uid(), ((storage.foldername(name))[2])::uuid));

drop policy if exists "fichiers : lus par l'expéditeur et le destinataire" on storage.objects;
create policy "fichiers : lus par l'expéditeur et le destinataire" on storage.objects for select to authenticated
  using (bucket_id = 'files' and auth.uid()::text in ((storage.foldername(name))[1], (storage.foldername(name))[2]));

-- ---------- Droits d'accès des utilisateurs connectés ----------
-- (Les nouveaux projets Supabase ne les donnent plus automatiquement.)
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.contacts to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert, delete on public.signals to authenticated;
grant insert on public.reports to authenticated;
grant usage, select on all sequences in schema public to authenticated;
