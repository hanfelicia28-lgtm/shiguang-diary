-- Pocket Planet / PostgreSQL for Supabase Auth.
-- Run once in a new Supabase project's SQL Editor, as the database owner.
-- This file contains schema only. Never commit real user records or credentials.
begin;

create schema if not exists planet_private;
revoke all on schema planet_private from public, anon, authenticated;

create function planet_private.touch_record()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := pg_catalog.clock_timestamp();
  new.revision := old.revision + 1;
  return new;
end;
$$;
revoke all on function planet_private.touch_record() from public, anon, authenticated;

create function planet_private.valid_tags(value jsonb)
returns boolean language sql immutable strict set search_path = '' as $$
  select case when jsonb_typeof(value) <> 'array' then false else
    jsonb_array_length(value) <= 30 and not exists (
      select 1 from jsonb_array_elements(value) as tag
      where jsonb_typeof(tag) <> 'string' or char_length(tag #>> '{}') > 100
    ) end;
$$;
revoke all on function planet_private.valid_tags(jsonb) from public, anon, authenticated;
grant usage on schema planet_private to authenticated;
grant execute on function planet_private.valid_tags(jsonb) to authenticated;

create table public.planet_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0)
);

-- IDs stay text to support existing browser backups, including older non-UUID IDs.
create table public.planet_diary_entries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 128),
  entry_type text not null default 'diary' check (entry_type in ('diary', 'note')),
  title text not null default '' check (char_length(title) <= 160),
  content text not null default '' check (char_length(content) <= 2000000),
  entry_date date not null default current_date,
  mood text not null default '' check (mood in ('', 'happy', 'calm', 'inspired', 'tired', 'sad')),
  tags jsonb not null default '[]'::jsonb check (planet_private.valid_tags(tags)),
  pinned boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0),
  primary key (user_id, id)
);

create table public.planet_collection_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 128),
  kind text not null check (kind in ('book', 'film')),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  creator text not null default '' check (char_length(creator) <= 160),
  release_year text not null default '' check (release_year = '' or release_year ~ '^[0-9]{4}$'),
  cover_url text not null default '' check (char_length(cover_url) <= 2048 and (cover_url = '' or cover_url ~ '^https://[^/@[:space:]]+([/?#]|$)')),
  state text not null default 'wish' check (state in ('wish', 'reading', 'done', 'favorite')),
  note text not null default '' check (char_length(note) <= 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0),
  primary key (user_id, id),
  unique (user_id, id, kind),
  check (kind <> 'film' or state <> 'reading')
);

-- A book or film can have several dated reviews (for rereads and rewatches).
create table public.planet_reviews (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 128),
  collection_item_id text not null,
  title text not null default '' check (char_length(title) <= 160),
  body text not null default '' check (char_length(body) <= 2000000),
  rating numeric(2,1) check (rating between 0 and 5 and mod(rating, 0.5) = 0),
  experienced_on date,
  contains_spoilers boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0),
  primary key (user_id, id),
  foreign key (user_id, collection_item_id) references public.planet_collection_items(user_id, id) on delete cascade
);

-- Explicit, editable public snapshots. No diary FK, no private review join/view.
-- Updating a private note/review does not update a published snapshot.
create table public.planet_showcase_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  collection_item_id text not null,
  kind text not null check (kind in ('book', 'film')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  creator text not null default '' check (char_length(creator) <= 160),
  cover_url text not null default '' check (char_length(cover_url) <= 2048 and (cover_url = '' or cover_url ~ '^https://[^/@[:space:]]+([/?#]|$)')),
  caption text not null default '' check (char_length(caption) <= 10000),
  sort_order integer not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 1 check (revision > 0),
  foreign key (user_id, collection_item_id, kind) references public.planet_collection_items(user_id, id, kind) on delete cascade,
  unique (user_id, collection_item_id)
);

create index planet_diary_dates on public.planet_diary_entries (user_id, entry_date desc) where deleted_at is null;
create index planet_diary_trash on public.planet_diary_entries (user_id, deleted_at) where deleted_at is not null;
create index planet_collection_kind on public.planet_collection_items (user_id, kind, state, updated_at desc);
create index planet_reviews_item on public.planet_reviews (user_id, collection_item_id, experienced_on desc) where deleted_at is null;
create index planet_showcase_public on public.planet_showcase_entries (user_id, kind, sort_order, id) where published_at is not null;

do $$
declare table_name text;
begin
  foreach table_name in array array['planet_profiles', 'planet_diary_entries', 'planet_collection_items', 'planet_reviews', 'planet_showcase_entries'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('create policy owner_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
    execute format('create policy owner_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy owner_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
    execute format('create policy owner_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', table_name);
    execute format('create trigger touch_record before update on public.%I for each row execute function planet_private.touch_record()', table_name);
  end loop;
end;
$$;

grant usage on schema public to anon, authenticated;
grant select on public.planet_showcase_entries to anon;
create policy published_select on public.planet_showcase_entries for select to anon, authenticated
  using (published_at is not null and published_at <= now());

comment on table public.planet_diary_entries is 'Private diary only. No anonymous grants and no publishing policy.';
comment on table public.planet_reviews is 'Private dated book and film reviews. Publication is an explicit snapshot copy.';
comment on table public.planet_showcase_entries is 'Public snapshots only when published_at is set and due. Never store private text here.';
commit;
