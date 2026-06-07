-- Run in the Supabase SQL editor to inspect the live public schema.

select
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
order by table_name, ordinal_position;

select
  tablename,
  policyname,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select
  table_name
from information_schema.views
where table_schema = 'public'
order by table_name;

select
  routine_name,
  routine_type,
  data_type
from information_schema.routines
where specific_schema = 'public'
order by routine_name;

select
  t.table_name,
  t.trigger_name,
  t.event_manipulation,
  t.action_statement
from information_schema.triggers t
where t.trigger_schema = 'public'
order by t.table_name, t.trigger_name;

select
  c.relname as relation_name,
  i.relname as index_name,
  pg_get_indexdef(i.oid) as index_definition
from pg_class c
join pg_index ix on ix.indrelid = c.oid
join pg_class i on i.oid = ix.indexrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
order by c.relname, i.relname;

