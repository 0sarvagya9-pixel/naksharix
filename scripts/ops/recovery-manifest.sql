-- Only the final SHA-256 of this stream is retained. No row or per-row digest is logged.
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
\if :{?source_snapshot}
SET TRANSACTION SNAPSHOT :'source_snapshot';
\endif
SET LOCAL search_path = pg_catalog;
SET LOCAL row_security = off;
SET LOCAL timezone = 'UTC';
SET LOCAL datestyle = 'ISO, YMD';
SET LOCAL intervalstyle = 'postgres';
SET LOCAL extra_float_digits = 3;
SET LOCAL bytea_output = 'hex';

WITH namespaces AS (
  SELECT oid, nspname FROM pg_namespace
  WHERE left(nspname, 3) <> 'pg_' AND nspname <> 'information_schema'
), relations AS (
  SELECT n.nspname, c.* FROM namespaces n JOIN pg_class c ON c.relnamespace=n.oid
), objects AS (
  SELECT jsonb_build_array('schema',nspname) AS item FROM namespaces
  UNION ALL SELECT jsonb_build_array('relation',nspname,relname,relkind,relpersistence,relrowsecurity,relforcerowsecurity)
    FROM relations WHERE relkind IN ('r','p','v','m','S','f')
  UNION ALL SELECT jsonb_build_array('column',c.nspname,c.relname,row_number() OVER (PARTITION BY c.oid ORDER BY a.attnum),a.attname,format_type(a.atttypid,a.atttypmod),
    a.attnotnull,a.attidentity,a.attgenerated,pg_get_expr(d.adbin,d.adrelid))
    FROM relations c JOIN pg_attribute a ON a.attrelid=c.oid
    LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum
    WHERE c.relkind IN ('r','p','v','m','f') AND a.attnum>0 AND NOT a.attisdropped
  UNION ALL SELECT jsonb_build_array('index',i.nspname,i.relname,pg_get_indexdef(i.oid),ix.indisvalid,ix.indisready)
    FROM relations i JOIN pg_index ix ON ix.indexrelid=i.oid
  -- CHECK expressions created with BETWEEN can acquire a different associative
  -- AND tree when pg_restore reparses them. PostgreSQL's own precedence-aware
  -- rendering suppresses unnecessary parentheses for this comparison only;
  -- pg_dump continues to retain its normal definitions in the archive.
  UNION ALL SELECT jsonb_build_array('constraint',n.nspname,c.relname,k.conname,k.contype,
    pg_get_constraintdef(k.oid,k.contype='c'),k.convalidated)
    FROM namespaces n JOIN pg_constraint k ON k.connamespace=n.oid LEFT JOIN pg_class c ON c.oid=k.conrelid
  UNION ALL SELECT jsonb_build_array('trigger',c.nspname,c.relname,t.tgname,t.tgenabled,pg_get_triggerdef(t.oid))
    FROM relations c JOIN pg_trigger t ON t.tgrelid=c.oid WHERE NOT t.tgisinternal
  UNION ALL SELECT jsonb_build_array('routine',n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),pg_get_functiondef(p.oid))
    FROM namespaces n JOIN pg_proc p ON p.pronamespace=n.oid WHERE p.prokind IN ('f','p','w')
  UNION ALL SELECT jsonb_build_array('enum',n.nspname,t.typname,jsonb_agg(e.enumlabel ORDER BY e.enumsortorder))
    FROM namespaces n JOIN pg_type t ON t.typnamespace=n.oid JOIN pg_enum e ON e.enumtypid=t.oid
    GROUP BY n.nspname,t.typname
  UNION ALL SELECT jsonb_build_array('policy',c.nspname,c.relname,p.polname,p.polcmd,p.polpermissive,
    (SELECT jsonb_agg(role_name ORDER BY role_name COLLATE "C") FROM (
       SELECT CASE WHEN id=0 THEN 'public' ELSE pg_get_userbyid(id) END AS role_name FROM unnest(p.polroles) AS id) policy_roles),
    pg_get_expr(p.polqual,p.polrelid),pg_get_expr(p.polwithcheck,p.polrelid))
    FROM relations c JOIN pg_policy p ON p.polrelid=c.oid
  UNION ALL SELECT jsonb_build_array('sequence',c.nspname,c.relname,s.seqtypid::regtype::text,s.seqstart,s.seqincrement,s.seqmax,s.seqmin,s.seqcache,s.seqcycle)
    FROM relations c JOIN pg_sequence s ON s.seqrelid=c.oid
  UNION ALL SELECT jsonb_build_array('view',nspname,relname,pg_get_viewdef(oid)) FROM relations WHERE relkind IN ('v','m')
)
SELECT item::text FROM objects ORDER BY item::text COLLATE "C";

-- Hash rows one at a time and sort the fixed-size digests in PostgreSQL.
-- ONLY prevents a parent table from counting rows twice through inheritance.
SELECT format(
  'SELECT jsonb_build_array(''row'',%L,%L,encode(sha256(convert_to(to_jsonb(t)::text,''UTF8'')),''hex''))::text COLLATE "C" AS entry FROM ONLY %I.%I AS t ORDER BY entry',
  n.nspname,c.relname,n.nspname,c.relname)
FROM pg_namespace n JOIN pg_class c ON n.oid=c.relnamespace
WHERE left(n.nspname,3)<>'pg_' AND n.nspname<>'information_schema' AND c.relkind IN ('r','m')
ORDER BY n.nspname COLLATE "C", c.relname COLLATE "C"
\gexec

COMMIT;
