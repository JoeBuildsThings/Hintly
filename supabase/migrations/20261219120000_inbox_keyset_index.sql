-- Inbox keyset pagination index.
--
-- The inbox orders by (created_at DESC, id DESC) and pages with a composite
-- cursor on both columns (src/features/messages/inbox-page.ts). Adding id to
-- the index lets PostgreSQL read each page straight from the index, in order,
-- including the tie-break on id, with no sort step.
--
-- The new index covers every query the old one served (its leading columns
-- are the old index), so the old one is dropped rather than kept as
-- duplicate write cost. The partial unread index is unchanged: it serves the
-- unread count, which does not order by id.
--
-- Not CONCURRENTLY: migrations run inside a transaction. At launch the table
-- is small, so the brief lock is negligible. For a large table, create the
-- index CONCURRENTLY by hand first; the IF NOT EXISTS below then skips it.

create index if not exists messages_recipient_created_id_idx
  on public.messages (recipient_id, created_at desc, id desc);

drop index if exists public.messages_recipient_created_idx;
