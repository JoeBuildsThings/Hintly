-- Schedules deletion of expired rate-limit counters with pg_cron.
--
-- NOT A MIGRATION. Run it deliberately, once per environment, after:
--   1. migration 20261219010000_resilient_rate_limits.sql is applied, and
--   2. the pg_cron extension is enabled (Supabase Dashboard: Integrations >
--      Cron, or Database > Extensions > pg_cron).
-- Run it as the postgres role (Supabase SQL editor or psql). The job then runs
-- as postgres, the only role allowed to call private.prune_rate_limit_counters.
--
-- Re-running is safe: cron.schedule updates an existing job with the same
-- name. See docs/DATABASE.md "Rate-limit counter cleanup".

select cron.schedule(
  'hintly-prune-rate-limit-counters',
  '*/15 * * * *',
  $$select private.prune_rate_limit_counters()$$
);

-- pg_cron keeps a row per run in cron.job_run_details. Keep a week of history.
select cron.schedule(
  'hintly-prune-cron-history',
  '17 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);
