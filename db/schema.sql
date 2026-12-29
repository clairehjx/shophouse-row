-- Shophouse Row: the database (Neon Postgres).
-- Safe to run again: everything is "if not exists" or "or replace".
-- Run it with `npm run db:setup` (new street) or `npm run db:migrate` (moves the old one over).
-- The item catalogue stays in code (src/pixel/items.js); only player data lives here.

create table if not exists players (
  id              text primary key,                 -- e.g. 'claireh'
  name            text not null,
  name_lower      text not null unique,             -- case-insensitive login match
  shop_type       text,
  is_admin        boolean not null default false,
  setup_complete  boolean not null default false,
  avatar          jsonb,
  last_seen_at    timestamptz,
  created_at      timestamptz not null default now()
);

-- Secret codes are bcrypt-hashed (never plaintext). Set/reset by the admin.
create table if not exists secret_codes (
  player_id   text primary key references players(id) on delete cascade,
  code_hash   text not null
);

create table if not exists shops (
  owner_id      text primary key references players(id) on delete cascade,
  sign_text     text,
  awning_color  text,
  wall_color    text,
  roof_color    text,
  facade_item   text,
  greeting      text,
  interior      jsonb not null default '[]',         -- ground-floor placements
  interior2     jsonb not null default '[]',         -- 2nd-floor placements
  interior_theme text,                               -- chosen interior theme (null = match shop)
  updated_at    timestamptz not null default now()
);
-- Additive for existing projects (introduced with the interior upgrade):
alter table shops add column if not exists interior_theme text;

create table if not exists inventory (
  player_id   text not null references players(id) on delete cascade,
  item_id     text not null,                         -- 'gift' | 'book:Matilda' | 'creation:cr5' ...
  qty         integer not null default 0,
  primary key (player_id, item_id)
);

-- Custom pixel creations: global registry (so a traded/gifted creation renders for anyone).
create table if not exists creations (
  id          text primary key,                      -- 'cr5'
  name        text not null,
  sprite      jsonb not null,                        -- array of row strings
  by_player   text references players(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists trades (
  id                text primary key,
  from_player       text not null references players(id) on delete cascade,
  to_player         text not null references players(id) on delete cascade,
  offered_item_id   text not null,
  requested_item_id text not null,
  status            text not null default 'pending', -- pending | accepted | declined | retracted
  created_at        timestamptz not null default now()
);

create table if not exists messages (
  id          text primary key,
  from_player text not null references players(id) on delete cascade,
  to_player   text not null references players(id) on delete cascade,
  body        text not null,
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Admin broadcast announcements: Claire H. posts → everyone sees them in the News tab.
create table if not exists announcements (
  id          text primary key,
  body        text not null,
  by_player   text references players(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Per-player "last time I opened the News tab" — anything newer counts as unread.
alter table players add column if not exists news_seen_at timestamptz;

-- Lightweight play-session log (admin-read only). One row per session; a >10-min
-- online gap starts a new one. Online time = last_ping_at − started_at;
-- active time = active_seconds (only beats with real input accrue it).
create table if not exists sessions (
  id             text primary key,
  player_id      text not null references players(id) on delete cascade,
  started_at     timestamptz not null default now(),
  last_ping_at   timestamptz not null default now(),
  last_active_at timestamptz,
  active_seconds integer not null default 0
);

create index if not exists idx_inventory_player on inventory(player_id);
create index if not exists idx_trades_to on trades(to_player, status);
create index if not exists idx_messages_to on messages(to_player, read);
create index if not exists idx_announcements_created on announcements(created_at desc);
create index if not exists idx_sessions_player on sessions(player_id, last_ping_at desc);

create index if not exists idx_trades_from on trades(from_player);
create index if not exists idx_messages_from on messages(from_player);

-- Bags. Each of these is one step in the database, so two taps at once can't copy or lose an item.
create or replace function bag_add(who text, item text, n integer) returns void language sql as $$
  insert into inventory (player_id, item_id, qty) values (who, item, n)
  on conflict (player_id, item_id) do update set qty = inventory.qty + excluded.qty;
$$;

-- Takes one, or the whole stack. False if there was nothing to take.
create or replace function bag_take(who text, item text, whole boolean) returns boolean language plpgsql as $$
declare had integer;
begin
  select qty into had from inventory where player_id = who and item_id = item for update;
  if had is null then return false; end if;
  if whole or had <= 1 then delete from inventory where player_id = who and item_id = item;
  else update inventory set qty = qty - 1 where player_id = who and item_id = item; end if;
  return had >= 1;
end $$;

-- Accept a trade: 'ok', 'missing' (no such open offer), 'offer_gone' or 'yours_gone'.
create or replace function accept_trade(trade text, me text) returns text language plpgsql as $$
declare t trades%rowtype; theirs integer; mine integer;
begin
  select * into t from trades where id = trade and to_player = me and status = 'pending' for update;
  if not found then return 'missing'; end if;
  -- Lock both bags in a fixed order, so two trades crossing each other can't get stuck
  perform 1 from inventory where (player_id, item_id) in ((t.from_player, t.offered_item_id), (t.to_player, t.requested_item_id))
    order by player_id, item_id for update;
  select qty into theirs from inventory where player_id = t.from_player and item_id = t.offered_item_id;
  select qty into mine from inventory where player_id = t.to_player and item_id = t.requested_item_id;
  if coalesce(theirs, 0) < 1 or coalesce(mine, 0) < 1 then
    update trades set status = 'declined' where id = trade;
    return case when coalesce(theirs, 0) < 1 then 'offer_gone' else 'yours_gone' end;
  end if;
  perform bag_take(t.from_player, t.offered_item_id, false);
  perform bag_take(t.to_player, t.requested_item_id, false);
  perform bag_add(t.to_player, t.offered_item_id, 1);
  perform bag_add(t.from_player, t.requested_item_id, 1);
  update trades set status = 'accepted' where id = trade;
  return 'ok';
end $$;

-- Give one item away, with the note that tells them. False if you don't have it.
create or replace function give_gift(me text, friend text, item text, note_id text, note text) returns boolean language plpgsql as $$
begin
  if not bag_take(me, item, false) then return false; end if;
  perform bag_add(friend, item, 1);
  insert into messages (id, from_player, to_player, body) values (note_id, me, friend, note);
  return true;
end $$;
