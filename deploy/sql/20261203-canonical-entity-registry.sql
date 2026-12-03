BEGIN;
CREATE TABLE IF NOT EXISTS public."NxRegistryRevision" (
  hash text PRIMARY KEY CHECK (hash ~ '^[0-9a-f]{64}$'),
  version integer NOT NULL CHECK (version > 0),
  metadata jsonb NOT NULL CHECK (jsonb_typeof(metadata) = 'object')
);
CREATE TABLE IF NOT EXISTS public."NxRegistryEntity" (
  revision text NOT NULL REFERENCES public."NxRegistryRevision"(hash),
  id text NOT NULL,
  kind text NOT NULL,
  source_key text NOT NULL,
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object'
    AND payload ?& ARRAY['id','kind','key','source','sourceHash','labels','status','owner','review']
    AND id = payload->>'id' AND kind = payload->>'kind' AND source_key = payload->>'key'
    AND (payload->>'sourceHash') ~ '^[0-9a-f]{64}$'
    AND payload->>'status' IN ('active','planned','held','deferred')),
  PRIMARY KEY (revision,id),
  UNIQUE (revision,kind,source_key)
);
CREATE TABLE IF NOT EXISTS public."NxRegistryEdge" (
  revision text NOT NULL,
  source_id text NOT NULL,
  target_id text NOT NULL,
  relation text NOT NULL,
  PRIMARY KEY (revision,source_id,target_id,relation),
  FOREIGN KEY (revision,source_id) REFERENCES public."NxRegistryEntity"(revision,id),
  FOREIGN KEY (revision,target_id) REFERENCES public."NxRegistryEntity"(revision,id),
  CHECK (source_id <> target_id AND length(relation)>0)
);
COMMIT;
