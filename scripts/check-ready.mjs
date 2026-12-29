import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
if (!process.env.DATABASE_URL?.startsWith('file:')) throw new Error('Set DATABASE_URL to the SQLite file URL.');
const client = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL }) });
try {
  await client.vehicle.count();
  await client.session.count();
  console.log('SQLite database and schema are ready.');
} catch {
  console.error('SQLite database is not ready. Check migrations and data volume permissions.');
  process.exitCode = 1;
} finally {
  await client.$disconnect();
}
