-- "Contract" step for migration 20261219010000. NOT A MIGRATION YET.
--
-- 20261219010000 keeps the function signatures used by the application at
-- 241a8f1 as thin wrappers so the database can be migrated before the new
-- application is deployed. Once the new application is live everywhere
-- (production and every preview that uses this database) and no old
-- deployment can still serve traffic:
--
--   1. Copy this file to supabase/migrations/<timestamp>_drop_legacy_rpc_signatures.sql
--      with a timestamp later than every existing migration.
--   2. Apply it with `npx supabase@3.7.0 db push`.
--
-- It is kept outside supabase/migrations on purpose: `db push` applies every
-- file in that folder, which would remove the wrappers in the same step that
-- adds them. tests/integration/permissions.test.ts runs this file inside a
-- rolled-back transaction to prove it applies cleanly.

drop function if exists public.submit_anonymous_message(text, text, text);
drop function if exists public.check_auth_rate_limit(text, text);
