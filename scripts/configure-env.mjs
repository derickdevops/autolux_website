import { randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
const origin = process.env.APP_ORIGIN;
if (!origin || new URL(origin).origin !== origin)
  throw new Error(
    "Set APP_ORIGIN to the exact browser origin, without a trailing slash.",
  );
const root = randomBytes(32).toString("hex"),
  app = randomBytes(32).toString("hex");
const files = {
  ".env.postgres": `POSTGRES_USER=postgres\nPOSTGRES_PASSWORD=${root}\nPOSTGRES_DB=autolux\n`,
  ".env.migrate": `DATABASE_URL=postgresql://postgres:${root}@autolux-postgres:5432/autolux\nAPP_DB_PASSWORD=${app}\n`,
  ".env.app": `DATABASE_URL=postgresql://autolux_app:${app}@autolux-postgres:5432/autolux\nAPP_ORIGIN=${origin}\nUPLOAD_DIR=/app/uploads\n`,
};
for (const [name, value] of Object.entries(files))
  await writeFile(name, value, { flag: "wx", mode: 0o600 });
console.log(
  "Created protected environment files with random credentials. Existing files are never overwritten. Back them up securely.",
);
