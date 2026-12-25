-- 365-Day Transformation Tracker: database, PIN lock and security rules.
-- Run this whole file once in Supabase > SQL Editor.
create extension if not exists pgcrypto with schema extensions;

-- ---------- data tables ----------
create table profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null default gen_random_uuid() unique,
  baseline_date date not null default '2027-01-01',
  weight numeric check (weight > 0 and weight < 500),
  waist_cm numeric check (waist_cm > 0),
  sleep_hours numeric check (sleep_hours between 0 and 24),
  energy smallint check (energy between 1 and 5),
  mood smallint check (mood between 1 and 5),
  walk_minutes int check (walk_minutes >= 0),
  fitness_level text,
  equipment text,
  waist_unit text not null default 'cm' check (waist_unit in ('cm','in')),
  updated_at timestamptz not null default now()
);

create table daily_logs (
  id uuid not null default gen_random_uuid() unique,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  log_date date not null,
  weight numeric check (weight > 0 and weight < 500),
  waist_cm numeric check (waist_cm > 0),
  walk_minutes int check (walk_minutes between 0 and 1440),
  walk_km numeric check (walk_km >= 0),
  steps int check (steps >= 0),
  strength_done boolean,
  workout_name text,
  exercise_minutes int check (exercise_minutes between 0 and 1440),
  rest_day boolean,
  pain_notes text,
  meditation_done boolean,
  meditation_minutes int check (meditation_minutes between 0 and 1440),
  pranayama_done boolean,
  pranayama_minutes int check (pranayama_minutes between 0 and 1440),
  clarity smallint check (clarity between 1 and 5),
  stress smallint check (stress between 1 and 5),
  overthinking smallint check (overthinking between 1 and 5),
  journal_done boolean,
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  emotion text,
  social_done boolean,
  outdoor_minutes int check (outdoor_minutes between 0 and 1440),
  enjoyed_done boolean,
  reflection text,
  sleep_hours numeric check (sleep_hours between 0 and 24),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  wake_time time,
  bed_time time,
  notes text,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)          -- one record per day, so no duplicates
);

create table exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, muscle text, equipment text, instructions text,
  sets int, reps text, precautions text,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  exercise_ids jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  log_date date not null,
  name text not null,
  minutes int check (minutes between 0 and 1440),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table session_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null,
  exercise_id uuid not null,
  set_no int not null,
  reps int check (reps >= 0),
  weight numeric check (weight >= 0),
  seconds int check (seconds >= 0),
  updated_at timestamptz not null default now(),
  foreign key (user_id, session_id) references workout_sessions(user_id, id) on delete cascade,
  foreign key (user_id, exercise_id) references exercises(user_id, id) on delete cascade
);

create table habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  icon text,
  source text,                              -- linked daily-log field, if any
  per_week int not null default 7 check (per_week between 1 and 7),
  status text not null default 'active' check (status in ('active','paused','archived')),
  position int not null default 0,
  start_date date,
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

create table habit_entries (
  id uuid not null default gen_random_uuid() unique,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  status text not null check (status in ('done','skipped','none')),
  updated_at timestamptz not null default now(),
  primary key (user_id, habit_id, log_date),
  foreign key (user_id, habit_id) references habits(user_id, id) on delete cascade
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category text not null check (category in ('physical','mental','emotional')),
  title text not null, description text, unit text,
  metric text not null default 'manual',
  start_value numeric, target_value numeric, current_value numeric,
  start_date date, target_date date,
  milestones jsonb not null default '[]',
  completed_on date,
  updated_at timestamptz not null default now()
);

create table journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  log_date date not null,
  category text not null default 'Thoughts',
  body text not null,
  tags jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table reviews (
  id uuid not null default gen_random_uuid() unique,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('week','month')),
  period_start date not null,
  answers jsonb not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, period_start)
);

create index on workout_sessions (user_id, log_date);
create index on session_sets (user_id, session_id);
create index on session_sets (user_id, exercise_id);
create index on journal_entries (user_id, log_date);

-- ---------- PIN lock (no direct access from the app) ----------
create table app_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  failed int not null default 0,
  locked_until timestamptz
);
create table app_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id text not null,
  expires_at timestamptz not null,
  hard_expires_at timestamptz not null,
  primary key (user_id, session_id)
);
alter table app_pins enable row level security;
alter table app_unlocks enable row level security;
revoke all on app_pins, app_unlocks from anon, authenticated;

create function is_unlocked() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_unlocks
    where user_id = auth.uid() and session_id = auth.jwt()->>'session_id'
      and expires_at > now() and hard_expires_at > now())
$$;

-- idle limit 30 minutes, absolute limit 12 hours
create function open_session() returns void
language sql security definer set search_path = public as $$
  insert into app_unlocks values
    (auth.uid(), auth.jwt()->>'session_id', now() + interval '30 minutes', now() + interval '12 hours')
  on conflict (user_id, session_id) do update
    set expires_at = excluded.expires_at, hard_expires_at = excluded.hard_expires_at
$$;

-- returns 'ok', 'wrong' or 'locked'. (No exception, so the fail counter is saved.)
create function check_pin(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare r app_pins;
begin
  select * into r from app_pins where user_id = auth.uid() for update;
  if not found then return 'wrong'; end if;
  if r.locked_until > now() then return 'locked'; end if;
  if r.pin_hash = crypt(p_pin, r.pin_hash) then
    update app_pins set failed = 0, locked_until = null where user_id = auth.uid();
    return 'ok';
  end if;
  -- every 5th wrong try locks for 15 minutes, then 30, 45 ...
  update app_pins set failed = r.failed + 1,
    locked_until = case when (r.failed + 1) % 5 = 0
      then now() + interval '15 minutes' * ((r.failed + 1) / 5) end
  where user_id = auth.uid();
  return case when (r.failed + 1) % 5 = 0 then 'locked' else 'wrong' end;
end $$;

create function pin_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'has_pin', exists (select 1 from app_pins where user_id = auth.uid()),
    'unlocked', is_unlocked())
$$;

create function set_first_pin(p_pin text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_pin !~ '^[0-9]{4,8}$' then return 'invalid'; end if;
  insert into app_pins (user_id, pin_hash) values (auth.uid(), crypt(p_pin, gen_salt('bf', 10)))
    on conflict do nothing;
  if not found then return 'exists'; end if;
  perform open_session();
  return 'ok';
end $$;

create function unlock_app(p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare r text;
begin
  r := check_pin(p_pin);
  if r = 'ok' then perform open_session(); end if;
  return r;
end $$;

create function change_pin(p_old text, p_new text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare r text;
begin
  if not is_unlocked() then return 'locked'; end if;
  if p_new !~ '^[0-9]{4,8}$' then return 'invalid'; end if;
  r := check_pin(p_old);
  if r = 'ok' then
    update app_pins set pin_hash = crypt(p_new, gen_salt('bf', 10)) where user_id = auth.uid();
    delete from app_unlocks where user_id = auth.uid() and session_id <> auth.jwt()->>'session_id';
  end if;
  return r;
end $$;

create function touch_session() returns void
language sql security definer set search_path = public as $$
  update app_unlocks set expires_at = now() + interval '30 minutes'
  where user_id = auth.uid() and session_id = auth.jwt()->>'session_id' and expires_at > now()
$$;

create function lock_app() returns void
language sql security definer set search_path = public as $$
  delete from app_unlocks where user_id = auth.uid() and session_id = auth.jwt()->>'session_id'
$$;

-- ---------- Row Level Security: own rows only, and only while unlocked ----------
create function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','daily_logs','exercises','routines','workout_sessions',
    'session_sets','habits','habit_entries','goals','journal_entries','reviews'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy own_unlocked on %I for all to authenticated
      using (user_id = auth.uid() and is_unlocked())
      with check (user_id = auth.uid() and is_unlocked())', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create trigger touch before update on %I for each row execute function set_updated_at()', t);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

-- ---------- first-time data and restore (each is all-or-nothing) ----------
create function import_rows(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare t text; r jsonb; cols text;
begin
  foreach t in array array['profiles','daily_logs','exercises','routines','workout_sessions',
    'session_sets','habits','habit_entries','goals','journal_entries','reviews'] loop
    for r in select * from jsonb_array_elements(coalesce(p->t, '[]')) loop
      r := r || jsonb_build_object('user_id', auth.uid());
      select string_agg(quote_ident(column_name), ',') into cols
        from information_schema.columns
        where table_schema = 'public' and table_name = t and r ? column_name;
      execute format('insert into %I (%s) select %s from jsonb_populate_record(null::%I, $1)',
        t, cols, cols, t) using r;
    end loop;
  end loop;
end $$;

create function seed_defaults(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not is_unlocked() then raise exception 'locked' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  if exists (select 1 from profiles where user_id = auth.uid()) then return; end if;
  perform import_rows(p);
end $$;

create function restore_data(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare t text;
begin
  if not is_unlocked() then raise exception 'locked' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p->'profiles','[]')) <> 1 then
    raise exception 'This is not a valid backup file';
  end if;
  foreach t in array array['reviews','journal_entries','goals','habit_entries','habits',
    'session_sets','workout_sessions','routines','exercises','daily_logs','profiles'] loop
    execute format('delete from %I where user_id = auth.uid()', t);
  end loop;
  perform import_rows(p);
end $$;

create function delete_all_data(p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare r text; t text;
begin
  if not is_unlocked() then return 'locked'; end if;
  r := check_pin(p_pin);
  if r <> 'ok' then return r; end if;
  foreach t in array array['reviews','journal_entries','goals','habit_entries','habits',
    'session_sets','workout_sessions','routines','exercises','daily_logs','profiles'] loop
    execute format('delete from %I where user_id = auth.uid()', t);
  end loop;
  return 'ok';
end $$;

-- only signed-in users can call functions; helpers cannot be called at all
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function is_unlocked(), pin_status(), set_first_pin(text), unlock_app(text),
  change_pin(text,text), touch_session(), lock_app(), import_rows(jsonb), seed_defaults(jsonb),
  restore_data(jsonb), delete_all_data(text) to authenticated;
