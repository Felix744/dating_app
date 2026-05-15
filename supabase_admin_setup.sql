-- ═══════════════════════════════════════════════════════════════
-- ADMIN SETUP — run this in Supabase SQL Editor AFTER supabase_setup.sql
-- Dashboard → SQL Editor → New query → paste → Run
-- ═══════════════════════════════════════════════════════════════


-- ─────────────────────────────────────────────
-- 1. Add is_banned + created_at to profiles
--    (safe to run even if already exist)
-- ─────────────────────────────────────────────
alter table profiles
  add column if not exists is_banned  boolean      not null default false,
  add column if not exists created_at timestamptz  not null default now();


-- ─────────────────────────────────────────────
-- 2. admins table
-- ─────────────────────────────────────────────
create table if not exists admins (
  user_id uuid references auth.users primary key,
  created_at timestamptz default now()
);

alter table admins enable row level security;

-- Only admins can read the admins table (avoids info-leak to normal users)
drop policy if exists "admins_select" on admins;
create policy "admins_select" on admins
  for select using (auth.uid() = user_id);


-- ─────────────────────────────────────────────
-- 3. is_admin() helper  — security definer so
--    RLS policies can call it without recursion
-- ─────────────────────────────────────────────
create or replace function is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from admins where user_id = auth.uid()
  );
$$;


-- ─────────────────────────────────────────────
-- 4. profiles — add admin override policies
-- ─────────────────────────────────────────────

-- Admins can read ALL profiles (including banned ones)
drop policy if exists "profiles_select_admin" on profiles;
create policy "profiles_select_admin" on profiles
  for select using (is_admin());

-- Admins can update any profile (e.g. set is_banned)
drop policy if exists "profiles_update_admin" on profiles;
create policy "profiles_update_admin" on profiles
  for update using (is_admin());

-- Admins can delete any profile
drop policy if exists "profiles_delete_admin" on profiles;
create policy "profiles_delete_admin" on profiles
  for delete using (is_admin());


-- ─────────────────────────────────────────────
-- 5. matches — admin read
-- ─────────────────────────────────────────────
drop policy if exists "matches_select_admin" on matches;
create policy "matches_select_admin" on matches
  for select using (is_admin());


-- ─────────────────────────────────────────────
-- 6. messages — admin read
-- ─────────────────────────────────────────────
drop policy if exists "messages_select_admin" on messages;
create policy "messages_select_admin" on messages
  for select using (is_admin());


-- ─────────────────────────────────────────────
-- 7. likes — admin read
-- ─────────────────────────────────────────────
drop policy if exists "likes_select_admin" on likes;
create policy "likes_select_admin" on likes
  for select using (is_admin());


-- ═══════════════════════════════════════════════════════════════
-- 8. INSERT YOUR FIRST ADMIN
--
--    Replace <YOUR_USER_UUID> with the UUID of the user you want
--    to make admin. Find it in:
--      Supabase Dashboard → Authentication → Users → copy the UUID
--
-- ═══════════════════════════════════════════════════════════════
-- insert into admins (user_id) values ('<YOUR_USER_UUID>');


-- ─────────────────────────────────────────────
-- Done! Visit /admin in your app (web build) to
-- access the dashboard with the admin account.
-- ─────────────────────────────────────────────
