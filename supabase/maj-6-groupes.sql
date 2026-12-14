-- =====================================================================
--  CVN Conversation : mise à jour n°6 — conversations de groupe
--  À coller dans Supabase > SQL Editor > New query > Run. Rien à modifier.
--  On peut le relancer sans risque.
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.groups (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id  uuid not null references public.groups(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  added_by  uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

create table if not exists public.group_messages (
  id         bigint generated always as identity primary key,
  group_id   uuid not null references public.groups(id) on delete cascade,
  sender     uuid references public.profiles(id) on delete set null,
  kind       text not null check (kind in ('text','wizz','wink','gif','system')),
  body       text not null default '' check (char_length(body) <= 4000),
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists group_messages_group_idx on public.group_messages (group_id, created_at desc);

-- ---------- Fonctions utiles (sécurisées, évitent les boucles de règles) ----------
create or replace function public.is_group_member(g uuid, u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = g and user_id = u);
$$;

create or replace function public.shares_group(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members x join group_members y on x.group_id = y.group_id
                 where x.user_id = a and y.user_id = b);
$$;

-- ---------- Règles d'accès ----------
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_messages enable row level security;

drop policy if exists "je vois mes groupes" on public.groups;
create policy "je vois mes groupes" on public.groups for select to authenticated
  using (public.is_group_member(id, auth.uid()));

drop policy if exists "je vois les membres de mes groupes" on public.group_members;
create policy "je vois les membres de mes groupes" on public.group_members for select to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "je lis les messages de mes groupes" on public.group_messages;
create policy "je lis les messages de mes groupes" on public.group_messages for select to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "j'écris dans mes groupes" on public.group_messages;
create policy "j'écris dans mes groupes" on public.group_messages for insert to authenticated
  with check (sender = auth.uid() and kind <> 'system' and public.is_group_member(group_id, auth.uid()));

grant select on public.groups, public.group_members to authenticated;
grant select, insert on public.group_messages to authenticated;

-- Dans un groupe, on voit le pseudo et la photo des autres membres (même s'ils ne sont pas tes amis)
drop policy if exists "profil lisible par moi et mes contacts" on public.profiles;
create policy "profil lisible par moi et mes contacts" on public.profiles for select to authenticated
  using (id = auth.uid()
         or exists (select 1 from public.contacts c where c.owner = auth.uid() and c.contact = profiles.id)
         or public.shares_group(auth.uid(), profiles.id));

-- ---------- Actions (créer, inviter, renommer, quitter) ----------
create or replace function public.group_system(p_group uuid, p_text text)
returns void language sql security definer set search_path = public as $$
  insert into group_messages (group_id, sender, kind, body) values (p_group, auth.uid(), 'system', left(p_text, 400));
$$;

create or replace function public.create_group(p_name text, p_members uuid[])
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_me uuid := auth.uid(); m uuid; v_n int := 0; v_pseudo text;
begin
  if v_me is null then raise exception 'not_logged_in'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then raise exception 'group_name'; end if;
  insert into groups (name, created_by) values (btrim(p_name), v_me) returning id into v_id;
  insert into group_members (group_id, user_id, added_by) values (v_id, v_me, v_me);
  foreach m in array coalesce(p_members, '{}') loop
    if m <> v_me and public.are_friends(v_me, m) and v_n < 19 then
      insert into group_members (group_id, user_id, added_by) values (v_id, m, v_me) on conflict do nothing;
      v_n := v_n + 1;
    end if;
  end loop;
  if v_n < 1 then raise exception 'group_members'; end if;
  select pseudo into v_pseudo from profiles where id = v_me;
  perform public.group_system(v_id, coalesce(v_pseudo, '?') || ' a créé le groupe « ' || btrim(p_name) || ' »');
  return v_id;
end $$;

create or replace function public.add_group_members(p_group uuid, p_members uuid[])
returns void language plpgsql security definer set search_path = public as $$
declare v_me uuid := auth.uid(); m uuid; v_count int; v_names text := ''; v_pseudo text;
begin
  if not public.is_group_member(p_group, v_me) then raise exception 'not_member'; end if;
  select count(*) into v_count from group_members where group_id = p_group;
  foreach m in array coalesce(p_members, '{}') loop
    if v_count >= 20 then raise exception 'group_full'; end if;
    if public.are_friends(v_me, m) and not public.is_group_member(p_group, m) then
      insert into group_members (group_id, user_id, added_by) values (p_group, m, v_me);
      v_count := v_count + 1;
      select pseudo into v_pseudo from profiles where id = m;
      v_names := v_names || case when v_names = '' then '' else ', ' end || coalesce(v_pseudo, '?');
    end if;
  end loop;
  if v_names <> '' then
    select pseudo into v_pseudo from profiles where id = v_me;
    perform public.group_system(p_group, coalesce(v_pseudo, '?') || ' a invité ' || v_names);
  end if;
end $$;

create or replace function public.rename_group(p_group uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v_pseudo text;
begin
  if not public.is_group_member(p_group, auth.uid()) then raise exception 'not_member'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 60 then raise exception 'group_name'; end if;
  update groups set name = btrim(p_name) where id = p_group;
  select pseudo into v_pseudo from profiles where id = auth.uid();
  perform public.group_system(p_group, coalesce(v_pseudo, '?') || ' a renommé le groupe en « ' || btrim(p_name) || ' »');
end $$;

create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_pseudo text;
begin
  if not public.is_group_member(p_group, auth.uid()) then return; end if;
  select pseudo into v_pseudo from profiles where id = auth.uid();
  perform public.group_system(p_group, coalesce(v_pseudo, '?') || ' a quitté le groupe');
  delete from group_members where group_id = p_group and user_id = auth.uid();
  if not exists (select 1 from group_members where group_id = p_group) then delete from groups where id = p_group; end if;
end $$;

revoke execute on function public.create_group(text, uuid[]), public.add_group_members(uuid, uuid[]), public.rename_group(uuid, text),
  public.leave_group(uuid), public.group_system(uuid, text) from anon, public;
grant execute on function public.create_group(text, uuid[]), public.add_group_members(uuid, uuid[]), public.rename_group(uuid, text),
  public.leave_group(uuid) to authenticated;

-- Anti-spam des Wizz dans un groupe : 1 toutes les 10 secondes par personne
create or replace function public.check_group_wizz()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'wizz' and exists (select 1 from group_messages where group_id = new.group_id and sender = new.sender
                                    and kind = 'wizz' and created_at > now() - interval '10 seconds') then
    raise exception 'wizz_too_soon';
  end if;
  return new;
end $$;
drop trigger if exists group_messages_check_wizz on public.group_messages;
create trigger group_messages_check_wizz before insert on public.group_messages
  for each row execute function public.check_group_wizz();

-- ---------- Temps réel ----------
do $$
declare t text;
begin
  foreach t in array array['group_messages','group_members','groups'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Notifications des messages de groupe ----------
create or replace function public.cvn_group_push_notify()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare v_tokens jsonb; v_group text; v_from text; v_body text; v_url text; v_secret text;
begin
  if new.kind = 'system' then return null; end if;
  if to_regclass('public.push_tokens') is null then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('token', t.token, 'platform', t.platform)), '[]'::jsonb)
    into v_tokens from push_tokens t join group_members m on m.user_id = t.user_id
    where m.group_id = new.group_id and m.user_id <> new.sender;
  if jsonb_array_length(v_tokens) = 0 then return null; end if;
  select name into v_group from groups where id = new.group_id;
  select pseudo into v_from from profiles where id = new.sender;
  v_body := coalesce(v_from, '?') || ' : ' || case new.kind
    when 'text' then left(new.body, 220)
    when 'wizz' then 'a envoyé un Wizz !'
    when 'gif'  then 'envoie un GIF'
    when 'wink' then 'envoie un clin d''œil'
    else '' end;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'cvn_project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'cvn_push_secret';
  if v_url is null or v_secret is null then return null; end if;
  perform net.http_post(
    url := rtrim(v_url, '/') || '/functions/v1/notify',
    body := jsonb_build_object('tokens', v_tokens, 'data', jsonb_build_object(
      'type', 'message', 'sender', 'g:' || new.group_id::text, 'name', coalesce(v_group, 'Groupe'), 'body', v_body, 'id', 'g' || new.id::text)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cvn-secret', v_secret),
    timeout_milliseconds := 8000);
  return null;
exception when others then
  return null;  -- une notification ratée ne doit jamais bloquer un message
end $$;
drop trigger if exists group_messages_push on public.group_messages;
create trigger group_messages_push after insert on public.group_messages
  for each row execute function public.cvn_group_push_notify();

select 'Groupes installés ✅' as "CVN";
