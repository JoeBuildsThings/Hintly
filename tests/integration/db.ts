import postgres from "postgres";

/**
 * Direct connection to the local test database, as the `postgres` role.
 *
 * Used only where the Data API cannot reach: inspecting catalog permissions,
 * holding a transaction open to test races, calling private functions and
 * ageing rate-limit counters. Refuses anything but a local database so it can
 * never be pointed at a hosted project by accident.
 */
export function testDatabase() {
  const url = process.env.SUPABASE_TEST_DB_URL;
  if (!url) {
    throw new Error("SUPABASE_TEST_DB_URL is not set. See docs/DEVELOPMENT.md.");
  }
  const host = new URL(url).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("SUPABASE_TEST_DB_URL must point at a local database.");
  }
  return postgres(url, { max: 5, onnotice: () => {}, idle_timeout: 5 });
}

export type TestDatabase = ReturnType<typeof testDatabase>;
