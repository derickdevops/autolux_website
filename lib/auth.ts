import {
  randomBytes,
  scrypt as callbackScrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "./db";
const scrypt = promisify(callbackScrypt);
export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString("hex");
  return (
    salt + ":" + ((await scrypt(value, salt, 64)) as Buffer).toString("hex")
  );
}
export async function verifyPassword(value: string, saved: string) {
  const [salt, hash] = saved.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex"),
    actual = (await scrypt(value, salt, 64)) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function currentUser() {
  const token = (await cookies()).get("autolux_session")?.value;
  if (!token || token.length !== 64) return null;
  const session = await db().session.findUnique({
    where: { id: digest(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date() || !session.user.active)
    return null;
  const { id, name, email, role, phone } = session.user;
  return { id, name, email, role, phone };
}
export async function newSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await db().session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db().session.create({
    data: {
      id: digest(token),
      userId,
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  (await cookies()).set("autolux_session", token, {
    httpOnly: true,
    secure: process.env.APP_ORIGIN?.startsWith("https://") || false,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
}
export async function endSession() {
  const jar = await cookies(),
    token = jar.get("autolux_session")?.value;
  if (token) await db().session.deleteMany({ where: { id: digest(token) } });
  jar.delete("autolux_session");
}
export async function rateLimit(scope: string, key: string, limit = 10) {
  const id = digest(scope + ":" + key);
  const now = new Date().toISOString();
  const reset = new Date(Date.now() + 10 * 60000).toISOString();
  const rows = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("id", "count", "resetsAt") VALUES (${id}, 1, ${reset})
    ON CONFLICT ("id") DO UPDATE SET "count" = CASE WHEN "RateLimit"."resetsAt" <= ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
    "resetsAt" = CASE WHEN "RateLimit"."resetsAt" <= ${now} THEN ${reset} ELSE "RateLimit"."resetsAt" END RETURNING "count"`;
  if (Math.random() < 0.03)
    await db().rateLimit.deleteMany({
      where: { resetsAt: { lt: new Date() } },
    });
  if (rows[0].count > limit)
    throw new HttpError(
      429,
      "Too many requests. Please try again in 10 minutes.",
    );
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
