-- Run this entire script in your Supabase SQL editor
-- Dashboard → SQL Editor → New query → paste → Run

-- ─────────────────────────────────────────────
-- 1. profiles table (may already exist)
-- ─────────────────────────────────────────────
create table if not exists profiles (
  id uuid references auth.users primary key,
  full_name text,
  birthday date,
  avatar_url text,
  interests text[],
  location text,
  updated_at timestamptz default now()
);

alter table profiles enable row level security;

drop policy if exists "profiles_select" on profiles;
drop policy if exists "profiles_insert" on profiles;
drop policy if exists "profiles_update" on profiles;

create policy "profiles_select" on profiles
  for select using (auth.role() = 'authenticated');

create policy "profiles_insert" on profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update" on profiles
  for update using (auth.uid() = id);


-- ─────────────────────────────────────────────
-- 2. likes table
-- ─────────────────────────────────────────────
create table if not exists likes (
  id uuid default gen_random_uuid() primary key,
  liker_id uuid references auth.users not null,
  liked_id uuid references auth.users not null,
  created_at timestamptz default now(),
  unique(liker_id, liked_id)
);

alter table likes enable row level security;

drop policy if exists "likes_insert" on likes;
drop policy if exists "likes_select" on likes;

create policy "likes_insert" on likes
  for insert with check (auth.uid() = liker_id);

create policy "likes_select" on likes
  for select using (auth.uid() = liker_id or auth.uid() = liked_id);


-- ─────────────────────────────────────────────
-- 3. matches table
-- ─────────────────────────────────────────────
create table if not exists matches (
  id uuid default gen_random_uuid() primary key,
  user1_id uuid references auth.users not null,
  user2_id uuid references auth.users not null,
  created_at timestamptz default now(),
  unique(user1_id, user2_id)
);

alter table matches enable row level security;

drop policy if exists "matches_insert" on matches;
drop policy if exists "matches_select" on matches;

create policy "matches_insert" on matches
  for insert with check (auth.uid() = user1_id);

create policy "matches_select" on matches
  for select using (auth.uid() = user1_id or auth.uid() = user2_id);


-- ─────────────────────────────────────────────
-- 4. messages table
-- ─────────────────────────────────────────────
create table if not exists messages (
  id uuid default gen_random_uuid() primary key,
  match_id uuid references matches on delete cascade not null,
  sender_id uuid references auth.users not null,
  content text not null,
  created_at timestamptz default now()
);

alter table messages enable row level security;

drop policy if exists "messages_insert" on messages;
drop policy if exists "messages_select" on messages;

create policy "messages_select" on messages
  for select using (
    exists (
      select 1 from matches
      where id = match_id
        and (user1_id = auth.uid() or user2_id = auth.uid())
    )
  );

create policy "messages_insert" on messages
  for insert with check (
    auth.uid() = sender_id and
    exists (
      select 1 from matches
      where id = match_id
        and (user1_id = auth.uid() or user2_id = auth.uid())
    )
  );

-- ─────────────────────────────────────────────
-- 5. Enable Realtime for messages
-- ─────────────────────────────────────────────
alter publication supabase_realtime add table messages;
