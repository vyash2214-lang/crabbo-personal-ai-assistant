-- Run once in Supabase: SQL Editor > New query > Run. Change the limits here and run again.
create table if not exists public.usage (user_id uuid, day date, n int not null, primary key (user_id, day));
alter table public.usage enable row level security; -- no policies: only the function below can touch it

create or replace function public.use_message() returns int
language plpgsql security definer set search_path = '' as $$
declare
  per_user constant int := 20;   -- messages per user per day (UTC)
  everyone constant int := 200;  -- all users together per day
  today date := (now() at time zone 'utc')::date;
  mine int; total int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.usage as u values (auth.uid(), today, 1)
    on conflict (user_id, day) do update set n = u.n + 1 where u.n < per_user returning n into mine;
  if mine is null then raise exception 'user_limit'; end if;
  insert into public.usage as u values ('00000000-0000-0000-0000-000000000000', today, 1)
    on conflict (user_id, day) do update set n = u.n + 1 where u.n < everyone returning n into total;
  if total is null then raise exception 'global_limit'; end if;
  return per_user - mine;
end $$;
revoke all on function public.use_message() from public, anon;
grant execute on function public.use_message() to authenticated;
