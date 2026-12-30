begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

insert into auth.users (id, email) values
  ('a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9', 'a@ai.test'),
  ('b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9', 'b@ai.test');
insert into auth.sessions (id, user_id) values
  ('a9000000-0000-4000-8000-00000000005e', 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9');

-- A new table must decide what AI apps may do with it, or this fails
select is_empty($$
  select t.tablename, c.cmd
    from pg_tables t cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) as c (cmd)
   where t.schemaname = 'public'
     and not exists (
       select 1 from pg_policies p
        where p.schemaname = 'public' and p.tablename = t.tablename
          and p.permissive = 'RESTRICTIVE' and p.cmd in ('ALL', c.cmd)
          and concat(p.qual, p.with_check) ~ 'is_app_login|login_is_live')
$$, 'every table has an AI app rule for reading, adding, changing and deleting');
select is(has_schema_privilege('authenticated', 'private', 'usage'), false, 'nobody logged in can reach the counter table');

-- A uses the app with their own login; no client_id in the token
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated","session_id":"a9000000-0000-4000-8000-0000000000ff"}';
insert into public.accounts (id, name, type, currency) values
  ('a9100000-0000-4000-8000-0000000000a1', 'BCEL One', 'bank', 'LAK'),
  ('a9100000-0000-4000-8000-0000000000a2', 'Cash', 'cash', 'LAK');
insert into public.people (id, name) values ('a9200000-0000-4000-8000-0000000000a1', 'Nok');
insert into public.trips (id, name, starts_on, ends_on) values ('a9300000-0000-4000-8000-0000000000a1', 'Vang Vieng', '2026-11-01', '2026-11-03');
insert into public.goals (id, name, target_minor, currency) values ('a9400000-0000-4000-8000-0000000000a1', 'Laptop', 1000000, 'LAK');
insert into public.transactions (id, account_id, category_id, kind, amount_minor, currency, description, transaction_date)
  select 'a9500000-0000-4000-8000-0000000000a1', 'a9100000-0000-4000-8000-0000000000a1', id, 'expense', -2500000, 'LAK', 'Noodles', '2026-11-02'
    from public.categories where kind = 'expense' and name = 'Food';
select lives_ok($$select public.move_money_with_person('a9200000-0000-4000-8000-0000000000a1', 'a9100000-0000-4000-8000-0000000000a1', true, 'LAK', 100000, 100000, '2026-11-02')$$, 'A''s own login still lends money');
select lives_ok($$select public.forgive_person_balance((select id from public.accounts where type = 'person'), '2026-11-03')$$, 'A''s own login still forgives a loan');
select lives_ok($$select public.move_money_with_person('a9200000-0000-4000-8000-0000000000a1', 'a9100000-0000-4000-8000-0000000000a1', true, 'LAK', 100000, 100000, '2026-11-04')$$, 'A lends again, so a loan is open');
select lives_ok($$update public.transactions set description = 'Noodle soup' where id = 'a9500000-0000-4000-8000-0000000000a1'$$, 'A''s own login still changes an entry');

-- Claude uses A's data with its own token: same person, plus a client_id
set local request.jwt.claims = '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated","session_id":"a9000000-0000-4000-8000-00000000005e","client_id":"c1a0de00-0000-4000-8000-000000000001"}';

-- It can look at what its tools need
select is((select count(*) from public.accounts where type <> 'person'), 2::bigint, 'it reads the accounts');
select is((select count(*) from public.account_balances where account_id = 'a9100000-0000-4000-8000-0000000000a1'), 1::bigint, 'it reads a balance');
select isnt_empty($$select 1 from public.categories where name = 'Food'$$, 'it reads the categories');
select is((select description from public.transactions where id = 'a9500000-0000-4000-8000-0000000000a1'), 'Noodle soup', 'it reads the history');
select is((select count(*) from public.profiles), 1::bigint, 'it reads only A''s profile');

-- and at nothing else
select is_empty('select 1 from public.people', 'it cannot see people');
select is_empty('select 1 from public.goals', 'it cannot see goals');
select is_empty('select 1 from public.budgets', 'it cannot see budgets');
select is_empty('select 1 from public.shortcut_keys', 'it cannot see Shortcut keys');
select is_empty('select 1 from public.transaction_audit', 'it cannot see the audit log');

-- It can add income and expenses
select lives_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, description, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', id, 'expense', -120000, 'LAK', 'From Claude', '2026-11-14' from public.categories where kind = 'expense' and name = 'Food'$$, 'it adds an expense');
select lives_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', id, 'income', 500000, 'LAK', '2026-11-14' from public.categories where kind = 'income' and name = 'Salary'$$, 'it adds income');

-- but no other kind of entry, not even through the app's own functions
select throws_ok($$insert into public.transactions (account_id, kind, amount_minor, currency, transaction_date)
  values ('a9100000-0000-4000-8000-0000000000a1', 'adjustment', 5, 'LAK', '2026-11-14')$$, '42501'::char(5), null, 'it cannot add a balance correction');
select throws_ok($$select public.create_transfer('a9100000-0000-4000-8000-0000000000a1', 'a9100000-0000-4000-8000-0000000000a2', 100, 100, '2026-11-14', null)$$, '42501'::char(5), null, 'it cannot make a transfer');
select throws_ok($$select public.set_account_balance('a9100000-0000-4000-8000-0000000000a1', 999, '2026-11-14', null)$$, 'P0002'::char(5), null, 'it cannot set a balance');
select throws_ok($$select public.forgive_person_balance((select id from public.accounts where type = 'person'), '2026-11-14')$$, 'P0002'::char(5), null, 'it cannot forgive a loan');
select throws_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select a.id, c.id, 'expense', -100, 'LAK', '2026-11-14' from public.accounts a, public.categories c where a.type = 'person' and c.kind = 'expense' and c.name = 'Food'$$, '42501'::char(5), null, 'it cannot add to an IOU jar');
select throws_ok($$insert into public.accounts (name, type, currency) values ('Fake', 'cash', 'LAK')$$, '42501'::char(5), null, 'it cannot make an account');
select throws_ok($$insert into public.categories (name, kind) values ('Fake', 'expense')$$, '42501'::char(5), null, 'it cannot make a category');
select throws_ok($$insert into public.shortcut_keys (name, account_id, currency, key_hash)
  values ('Sneaky', 'a9100000-0000-4000-8000-0000000000a1', 'LAK', encode(sha256('pw_sneaky'::bytea), 'hex'))$$, '42501'::char(5), null, 'it cannot make a Shortcut key');

-- It can't change or delete anything; the attempts run but touch no rows
update public.transactions set description = 'Hacked', deleted_at = now();
update public.accounts set name = 'Hacked', archived_at = now();
update public.categories set archived_at = now();
update public.profiles set display_name = 'Hacked';
delete from public.trips;
select is((select count(*) from public.transactions where description = 'Hacked' or deleted_at is not null), 0::bigint, 'it cannot change or delete an entry');
select is((select count(*) from public.accounts where name = 'Hacked' or archived_at is not null), 0::bigint, 'it cannot change an account');
select is((select count(*) from public.categories where archived_at is not null), 0::bigint, 'it cannot hide a category');
select is((select count(*) from public.profiles where display_name = 'Hacked'), 0::bigint, 'it cannot change the profile');
select is((select count(*) from public.trips), 1::bigint, 'it cannot delete a trip');

-- 100 entries an hour, then it has to wait (2 are used already)
select lives_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', c.id, 'expense', -n, 'LAK', '2026-11-15' from public.categories c, generate_series(1, 98) n where c.kind = 'expense' and c.name = 'Food'$$, 'it adds up to 100 entries in an hour');
select throws_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', id, 'expense', -1, 'LAK', '2026-11-15' from public.categories where kind = 'expense' and name = 'Food'$$, 'P0001'::char(5), 'ai_app_add_limit', 'entry 101 is refused');
reset role;
update private.ai_app_adds set window_started_at = now() - interval '61 minutes';
set local role authenticated;
select lives_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', id, 'expense', -1, 'LAK', '2026-11-15' from public.categories where kind = 'expense' and name = 'Food'$$, 'an hour later it can add again');

-- B's AI app sees and touches nothing of A
set local request.jwt.claims = '{"sub":"b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9","role":"authenticated","session_id":"a9000000-0000-4000-8000-00000000005e","client_id":"c1a0de00-0000-4000-8000-000000000001"}';
select is_empty('select 1 from public.categories', 'a token with someone else''s session reads nothing');

-- Disconnecting deletes the session, and the token stops at once
reset role;
delete from auth.sessions where id = 'a9000000-0000-4000-8000-00000000005e';
set local role authenticated;
set local request.jwt.claims = '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated","session_id":"a9000000-0000-4000-8000-00000000005e","client_id":"c1a0de00-0000-4000-8000-000000000001"}';
select is_empty('select 1 from public.transactions', 'after Disconnect it reads no entries');
select is_empty('select 1 from public.accounts', 'after Disconnect it reads no accounts');
select throws_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  values ('a9100000-0000-4000-8000-0000000000a1', gen_random_uuid(), 'expense', -1, 'LAK', '2026-11-15')$$, '42501'::char(5), null, 'after Disconnect it adds nothing');

-- A's own login never counts towards the limit
set local request.jwt.claims = '{"sub":"a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9","role":"authenticated","session_id":"a9000000-0000-4000-8000-0000000000ff"}';
select lives_ok($$insert into public.transactions (account_id, category_id, kind, amount_minor, currency, transaction_date)
  select 'a9100000-0000-4000-8000-0000000000a1', c.id, 'expense', -n, 'LAK', '2026-11-16' from public.categories c, generate_series(1, 120) n where c.kind = 'expense' and c.name = 'Food'$$, 'A''s own login has no hourly limit');

select * from finish();
rollback;
