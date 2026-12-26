-- Read-only diagnostics. Run in the SQL Editor of the project's database.
-- No rows, policies, or schema objects are changed.
select 'table_security' as section, c.relname as table_name,
       jsonb_build_object('rls_enabled', c.relrowsecurity, 'rls_forced', c.relforcerowsecurity) as details
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('students', 'users')
union all
select 'policies', tablename,
       jsonb_build_object('name', policyname, 'roles', roles, 'command', cmd,
                          'using', qual, 'with_check', with_check)
from pg_policies where schemaname = 'public' and tablename in ('students', 'users')
union all
select 'grants', table_name,
       jsonb_build_object('role', grantee, 'privilege', privilege_type)
from information_schema.role_table_grants
where table_schema = 'public' and table_name in ('students', 'users')
  and grantee in ('anon', 'authenticated')
union all
select 'counts', 'students', jsonb_build_object('count', count(*)) from public.students
union all
select 'counts', 'users', jsonb_build_object('count', count(*)) from public.users
order by section, table_name;
