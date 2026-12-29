import pg from "pg";
const password = process.env.APP_DB_PASSWORD;
if (!password || password.length < 20)
  throw new Error(
    "Supply APP_DB_PASSWORD through the migration environment file.",
  );
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  await client.query("BEGIN");
  const found = await client.query(
    "SELECT 1 FROM pg_roles WHERE rolname='autolux_app'",
  );
  if (!found.rowCount)
    await client.query(
      "CREATE ROLE autolux_app LOGIN PASSWORD " + pg.escapeLiteral(password),
    );
  await client.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
  await client.query("GRANT CONNECT ON DATABASE autolux TO autolux_app");
  await client.query("GRANT USAGE ON SCHEMA public TO autolux_app");
  await client.query(
    "GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO autolux_app",
  );
  await client.query(
    "GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO autolux_app",
  );
  await client.query(
    'REVOKE ALL ON TABLE "_prisma_migrations" FROM autolux_app',
  );
  await client.query("COMMIT");
  console.log(
    "Runtime role configured without superuser, role-creation, database-creation, or schema-creation rights. Re-run after future migrations.",
  );
} finally {
  await client.end();
}
