-- Rename the application schema from clinzo to brealth (product rebrand).
--
-- ALTER SCHEMA ... RENAME carries tables, types, sequences, views, policies,
-- triggers, defaults, grants and realtime publication membership, because
-- Postgres stores those by object id. Function bodies, function search_path
-- settings and pg_cron commands are stored as text, so they are rewritten here.
--
-- Rewrites replace whole-word "clinzo" (schema references, quoted schema names,
-- the online room prefix) and user-facing "Clinzo" in error messages. Names
-- where clinzo is followed by an underscore, such as vault secret names
-- (clinzo_patient_completion_pin_pepper, clinzo_expo_push_address_key) and the
-- clinzo_id result column, are referenced by stored data and stay unchanged.
--
-- The whole migration runs in one transaction: it applies fully or not at all.

ALTER SCHEMA clinzo RENAME TO brealth;

DO $$
DECLARE
  fn record;
  definition text;
  rewritten text;
  remaining integer;
BEGIN
  FOR fn IN
    SELECT p.oid, n.nspname, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname IN ('brealth', 'public')
      AND p.prokind IN ('f', 'p')
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e'
      )
  LOOP
    definition := pg_get_functiondef(fn.oid);
    IF definition !~ '\m(clinzo|Clinzo)\M' THEN
      CONTINUE;
    END IF;
    rewritten := regexp_replace(definition, '\mclinzo\M', 'brealth', 'g');
    rewritten := regexp_replace(rewritten, '\mClinzo\M', 'Brealth', 'g');
    EXECUTE rewritten;
  END LOOP;

  SELECT count(*) INTO remaining
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('brealth', 'public')
    AND p.prokind IN ('f', 'p')
    AND NOT EXISTS (
      SELECT 1 FROM pg_depend d
      WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e'
    )
    AND pg_get_functiondef(p.oid) ~ '\m(clinzo|Clinzo)\M';
  IF remaining > 0 THEN
    RAISE EXCEPTION 'Schema rename left % function definitions naming clinzo', remaining;
  END IF;
END $$;

DO $$
DECLARE
  job record;
BEGIN
  IF to_regclass('cron.job') IS NULL THEN
    RETURN;
  END IF;
  FOR job IN SELECT jobid, command FROM cron.job WHERE command ~ '\mclinzo\M' LOOP
    PERFORM cron.alter_job(
      job_id := job.jobid,
      command := regexp_replace(job.command, '\mclinzo\M', 'brealth', 'g')
    );
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
