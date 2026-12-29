import pg from "pg";
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
});
try {
  await client.connect();
  await client.query('SELECT 1 FROM "Vehicle" LIMIT 0');
  await client.query('SELECT 1 FROM "Session" LIMIT 0');
} catch {
  console.error(
    "Database/schema unavailable. Apply production migrations before starting AutoLux.",
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
