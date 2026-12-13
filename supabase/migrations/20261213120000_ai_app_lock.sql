-- An AI app the owner connects (like Claude) may look and add income or expenses, nothing else (docs/adr/020-ai-apps-look-and-add.md)
-- Its login token carries a client_id claim; a person's own login never does
create function private.is_app_login() returns boolean
language sql stable security invoker set search_path = '' as $$
  select (auth.jwt() ->> 'client_id') is null;
$$;

-- True for a person's own login, and for an AI app until it is disconnected (which deletes its session)
create function private.login_is_live() returns boolean
language sql stable security definer set search_path = '' as $$
  select (auth.jwt() ->> 'client_id') is null
      or exists (
        select 1 from auth.sessions s
         where s.id = (auth.jwt() ->> 'session_id')::uuid
           and s.user_id = auth.uid()
      );
$$;

-- Restrictive policies are added on top of "own rows only"; both must allow the action
-- Tables an AI app may read while it is connected, but never write to
do $$
declare
  v_table text;
begin
  foreach v_table in array array['currencies', 'profiles', 'accounts', 'categories', 'trips', 'transactions'] loop
    execute format('create policy "ai apps read while connected" on public.%I as restrictive for select to authenticated using ((select private.login_is_live()))', v_table);
    execute format('create policy "ai apps never change" on public.%I as restrictive for update to authenticated using ((select private.is_app_login())) with check ((select private.is_app_login()))', v_table);
    execute format('create policy "ai apps never delete" on public.%I as restrictive for delete to authenticated using ((select private.is_app_login()))', v_table);
  end loop;

  foreach v_table in array array['currencies', 'profiles', 'accounts', 'categories', 'trips'] loop
    execute format('create policy "ai apps never add" on public.%I as restrictive for insert to authenticated with check ((select private.is_app_login()))', v_table);
  end loop;

  -- Tables an AI app has no reason to see
  foreach v_table in array array['budgets', 'goals', 'goal_contributions', 'people', 'shortcut_keys', 'transaction_audit'] loop
    execute format('create policy "ai apps stay out" on public.%I as restrictive for all to authenticated using ((select private.is_app_login())) with check ((select private.is_app_login()))', v_table);
  end loop;
end $$;

-- The one thing an AI app can write: an income or expense on a real account, never an IOU jar
create policy "ai apps add income and expenses only" on public.transactions
  as restrictive for insert to authenticated with check (
    (select private.is_app_login())
    or (
      (select private.login_is_live())
      and kind in ('income', 'expense')
      and deleted_at is null
      and exists (select 1 from public.accounts a where a.id = transactions.account_id and a.type <> 'person')
    )
  );

-- At most 100 entries per person per hour from AI apps
create table private.ai_app_adds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  window_started_at timestamptz not null,
  adds integer not null
);

create function private.count_ai_app_add() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_adds integer;
begin
  insert into private.ai_app_adds as a (user_id, window_started_at, adds)
  values (auth.uid(), now(), 1)
  on conflict (user_id) do update
     set window_started_at = case when a.window_started_at <= now() - interval '1 hour' then now() else a.window_started_at end,
         adds = case when a.window_started_at <= now() - interval '1 hour' then 1 else a.adds + 1 end
  returning a.adds into v_adds;
  if v_adds > 100 then
    raise exception 'ai_app_add_limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger transactions_ai_app_limit
  before insert on public.transactions
  for each row when (not private.is_app_login())
  execute function private.count_ai_app_add();
