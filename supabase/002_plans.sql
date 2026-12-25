-- My Plans. Run this AFTER schema.sql (once). It does not change your existing records.
create table plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  version int not null default 1,
  is_current boolean not null default true,
  title text not null,
  objectives jsonb not null default '[]',
  milestones jsonb not null default '[]',
  workouts jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, month, version)
);
create unique index one_current_plan on plans (user_id, month) where is_current;

create table plan_weeks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id uuid not null,
  number int not null,
  name text not null,
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  objectives jsonb not null default '[]',
  reflection text,
  updated_at timestamptz not null default now(),
  foreign key (user_id, plan_id) references plans(user_id, id) on delete cascade
);

create table plan_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  plan_id uuid not null,
  task_date date not null,
  position int not null default 0,
  title text not null,
  area text not null default 'mind' check (area in ('morning','strength','mind','recovery')),
  link text,                                   -- daily-tracker field that completes this task
  minutes int check (minutes between 0 and 1440),
  details text,
  status text not null default 'pending' check (status in ('pending','done','skipped')),
  skip_reason text,
  note text,
  updated_at timestamptz not null default now(),
  foreign key (user_id, plan_id) references plans(user_id, id) on delete cascade
);
create index on plan_weeks (user_id, plan_id);
create index on plan_tasks (user_id, plan_id, task_date);

do $$
declare t text;
begin
  foreach t in array array['plans','plan_weeks','plan_tasks'] loop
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

-- Publish a plan in one step. The old version is kept, only marked "not current".
create function publish_plan(p jsonb, p_only_if_new boolean default false) returns void
language plpgsql security invoker set search_path = public as $$
declare m date := (p->'plans'->0->>'month')::date; v int;
begin
  if not is_unlocked() then raise exception 'locked' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
  select coalesce(max(version), 0) into v from plans where user_id = auth.uid() and month = m;
  if p_only_if_new and v > 0 then return; end if;
  update plans set is_current = false where user_id = auth.uid() and month = m and is_current;
  perform import_rows(jsonb_set(jsonb_set(p, '{plans,0,version}', to_jsonb(v + 1)), '{plans,0,is_current}', 'true'));
end $$;

-- the next three replace the earlier versions, now including the plan tables
create or replace function import_rows(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare t text; r jsonb; cols text;
begin
  foreach t in array array['profiles','daily_logs','exercises','routines','workout_sessions',
    'session_sets','habits','habit_entries','goals','journal_entries','reviews','plans','plan_weeks','plan_tasks'] loop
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

create or replace function restore_data(p jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare t text;
begin
  if not is_unlocked() then raise exception 'locked' using errcode = '42501'; end if;
  if jsonb_array_length(coalesce(p->'profiles','[]')) <> 1 then
    raise exception 'This is not a valid backup file';
  end if;
  -- a backup made before My Plans existed must not wipe your plans
  if p ? 'plans' then delete from plans where user_id = auth.uid(); end if;
  foreach t in array array['reviews','journal_entries','goals','habit_entries','habits',
    'session_sets','workout_sessions','routines','exercises','daily_logs','profiles'] loop
    execute format('delete from %I where user_id = auth.uid()', t);
  end loop;
  perform import_rows(p);
end $$;

create or replace function delete_all_data(p_pin text) returns text
language plpgsql security definer set search_path = public as $$
declare r text; t text;
begin
  if not is_unlocked() then return 'locked'; end if;
  r := check_pin(p_pin);
  if r <> 'ok' then return r; end if;
  foreach t in array array['plans','reviews','journal_entries','goals','habit_entries','habits',
    'session_sets','workout_sessions','routines','exercises','daily_logs','profiles'] loop
    execute format('delete from %I where user_id = auth.uid()', t);
  end loop;
  return 'ok';
end $$;

revoke execute on function publish_plan(jsonb, boolean) from public, anon;
grant execute on function publish_plan(jsonb, boolean) to authenticated;
