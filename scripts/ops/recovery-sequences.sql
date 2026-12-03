SET search_path = pg_catalog;
SELECT format('SELECT jsonb_build_array(''sequence_state'',%L,%L,last_value,is_called)::text FROM %I.%I',
 n.nspname,c.relname,n.nspname,c.relname)
FROM pg_namespace n JOIN pg_class c ON n.oid=c.relnamespace
WHERE left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema' AND c.relkind='S'
ORDER BY n.nspname COLLATE "C",c.relname COLLATE "C"
\gexec
