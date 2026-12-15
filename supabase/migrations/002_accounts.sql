-- v2.2: run once in the Supabase SQL Editor, after 001. Safe to run again; deletes no data.
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade, full_name text, email text,
  created_at timestamptz not null default now());
create table if not exists public.user_data (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null check (pg_column_size(data) < 5000000),
  version int not null default 1, updated_at timestamptz not null default now());
alter table public.profiles enable row level security;
alter table public.user_data enable row level security;
drop policy if exists own_profile on public.profiles;
create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists own_data on public.user_data;
create policy own_data on public.user_data for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.profiles to authenticated;
grant select, insert, update on public.user_data to authenticated;

create or replace function public.new_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, email) values (new.id, new.raw_user_meta_data->>'full_name', new.email) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_signup on auth.users;
create trigger on_signup after insert on auth.users for each row execute function public.new_profile();
insert into public.profiles (id, full_name, email) select id, raw_user_meta_data->>'full_name', email from auth.users on conflict do nothing;

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from public.usage where user_id = auth.uid();
  delete from auth.users where id = auth.uid(); -- cascades to profile and data
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
