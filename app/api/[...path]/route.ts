import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "@/lib/db";
import {
  currentUser,
  newSession,
  endSession,
  hashPassword,
  verifyPassword,
  HttpError,
  rateLimit,
} from "@/lib/auth";
import {
  registerSchema,
  loginSchema,
  vehicleSchema,
  requestSchema,
  driveSchema,
  validDate,
} from "@/lib/validation";
import { inventory, imageInclude } from "@/lib/inventory";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
const uploads = () => path.resolve(/* turbopackIgnore: true */ process.env.UPLOAD_DIR || "./uploads");
async function boundedBody(req: NextRequest, limit: number) {
  if (!req.body) return Buffer.alloc(0);
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > limit) { await reader.cancel(); throw new HttpError(413, 'Request is too large'); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}
async function body(req: NextRequest) {
  const text = (await boundedBody(req, 40000)).toString('utf8');
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}
async function handle(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  try {
    const parts = (await context.params).path,
      route = parts.join("/"),
      method = req.method;
    if (method !== "GET") {
      const expected = process.env.APP_ORIGIN || req.nextUrl.origin;
      if (req.headers.get("origin") !== expected)
        throw new HttpError(403, "Request origin is not allowed");
      const length = Number(req.headers.get("content-length") || 0);
      if (length > 11 * 1024 * 1024)
        throw new HttpError(413, "Request is too large");
    }
    if (route === "health")
      return json({ status: "alive", application: "autolux-usa" });
    if (route === "ready") {
      await db().setting.count();
      return json({ status: "ready", database: "connected" });
    }
    if (parts[0] === "media" && method === "GET") {
      const key = parts[1];
      if (!/^[a-f0-9-]{36}\.jpg$/.test(key || ""))
        throw new HttpError(404, "Image not found");
      try {
        return new NextResponse(await readFile(/* turbopackIgnore: true */ path.join(/* turbopackIgnore: true */ uploads(), key)), {
          headers: {
            "Content-Type": "image/jpeg",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      } catch {
        throw new HttpError(404, "Image not found");
      }
    }
    if (route === "vehicles" && method === "GET")
      return json(await inventory(req.nextUrl.searchParams));
    if (parts[0] === "vehicles" && parts[1] && method === "GET") {
      const item = await db().vehicle.findFirst({
        where: {
          OR: [{ id: parts[1] }, { slug: parts[1] }],
          status: { not: "ARCHIVED" },
        },
        include: imageInclude,
      });
      if (!item) throw new HttpError(404, "Vehicle not found");
      const related = await db().vehicle.findMany({
        where: {
          id: { not: item.id },
          bodyType: item.bodyType,
          status: "AVAILABLE",
        },
        include: imageInclude,
        take: 3,
      });
      return json({ item, related });
    }
    if (route === "compare" && method === "GET") {
      const ids = [
        ...new Set(
          (req.nextUrl.searchParams.get("ids") || "")
            .split(",")
            .filter(Boolean),
        ),
      ];
      if (ids.length > 3)
        throw new HttpError(400, "Compare up to three vehicles");
      return json({
        items: await db().vehicle.findMany({
          where: { id: { in: ids }, status: { not: "ARCHIVED" } },
          include: imageInclude,
        }),
      });
    }
    if (route === "settings" && method === "GET") {
      const settings = await db().setting.findUnique({
        where: { id: "dealership" },
      });
      const testimonials = settings?.showTestimonials
        ? await db().testimonial.findMany({ take: 8 })
        : [];
      return json({ settings, testimonials });
    }
    if (route === "auth/register" && method === "POST") {
      const data = registerSchema.parse(await body(req));
      await rateLimit("registration", "global", 30);
      const passwordHash = await hashPassword(data.password);
      try {
        const user = await db().user.create({
          data: {
            name: data.name,
            email: data.email,
            phone: data.phone,
            passwordHash,
          },
        });
        await newSession(user.id);
        return json({ ok: true }, 201);
      } catch (e) {
        if (
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === "P2002"
        )
          throw new HttpError(
            409,
            "Unable to register with these details. Try signing in.",
          );
        throw e;
      }
    }
    if (route === "auth/login" && method === "POST") {
      const data = loginSchema.parse(await body(req));
      await rateLimit("login-account", data.email, 10);
      await rateLimit("login-global", "global", 100);
      const user = await db().user.findUnique({ where: { email: data.email } });
      const dummy = "00000000000000000000000000000000:" + "00".repeat(64);
      const valid = await verifyPassword(
        data.password,
        user?.passwordHash || dummy,
      );
      if (!valid || !user?.active)
        throw new HttpError(401, "Email or password is incorrect");
      await newSession(user.id);
      return json({ ok: true });
    }
    if (route === "auth/logout" && method === "POST") {
      await endSession();
      return json({ ok: true });
    }
    const user = await currentUser();
    if (route === "auth/me" && method === "GET") return json({ user });
    if (
      (route === "inquiries" || route === "test-drives") &&
      method === "POST"
    ) {
      const raw = await body(req),
        isDrive = route === "test-drives";
      const data = isDrive ? driveSchema.parse(raw) : requestSchema.parse(raw);
      await rateLimit("form-email", data.email, 8);
      await rateLimit("form-global", "global", 80);
      if (
        isDrive &&
        !validDate((data as z.infer<typeof driveSchema>).requestedDate)
      )
        throw new HttpError(400, "Choose a real date within the next 90 days");
      await db().$transaction(
        async (tx) => {
          if (data.vehicleId) {
            const available = await tx.vehicle.findUnique({
              where: { id: data.vehicleId },
            });
            if (!available || available.status !== "AVAILABLE")
              throw new HttpError(
                409,
                "This vehicle is not available for requests",
              );
          }
          if (isDrive) {
            const drive = data as z.infer<typeof driveSchema>;
            await tx.testDrive.create({
              data: {
                vehicleId: drive.vehicleId,
                userId: user?.id,
                customerName: drive.customerName,
                email: drive.email,
                phone: drive.phone,
                message: drive.message,
                requestedDate: drive.requestedDate,
                requestedTime: drive.requestedTime,
              },
            });
          } else
            await tx.inquiry.create({
              data: {
                ...data,
                vehicleId: data.vehicleId || null,
                userId: user?.id,
              },
            });
        },
        { isolationLevel: "Serializable" },
      );
      return json(
        {
          message:
            "Your request has been saved. The dealership must contact you to confirm. No email delivery or appointment approval is implied.",
        },
        201,
      );
    }
    if (!user) throw new HttpError(401, "Please sign in to continue");
    if (route === "account" && method === "GET") {
      const [favorites, inquiries, testDrives] = await Promise.all([
        db().favorite.findMany({
          where: { userId: user.id },
          include: { vehicle: { include: imageInclude } },
        }),
        db().inquiry.findMany({
          where: { userId: user.id },
          include: { vehicle: true },
          orderBy: { createdAt: "desc" },
        }),
        db().testDrive.findMany({
          where: { userId: user.id },
          include: { vehicle: true },
          orderBy: { createdAt: "desc" },
        }),
      ]);
      return json({ user, favorites, inquiries, testDrives });
    }
    if (route === "account" && method === "PATCH") {
      const data = registerSchema
        .pick({ name: true, phone: true })
        .parse(await body(req));
      await db().user.update({ where: { id: user.id }, data });
      return json({ ok: true });
    }
    if (
      parts[0] === "favorites" &&
      parts[1] &&
      ["POST", "DELETE"].includes(method)
    ) {
      if (method === "POST") {
        const vehicle = await db().vehicle.findFirst({
          where: { id: parts[1], status: { not: "ARCHIVED" } },
        });
        if (!vehicle) throw new HttpError(404, "Vehicle not found");
        await db().favorite.upsert({
          where: { userId_vehicleId: { userId: user.id, vehicleId: parts[1] } },
          create: { userId: user.id, vehicleId: parts[1] },
          update: {},
        });
      } else
        await db().favorite.deleteMany({
          where: { userId: user.id, vehicleId: parts[1] },
        });
      return json({ ok: true });
    }
    if (parts[0] !== "admin") throw new HttpError(404, "Endpoint not found");
    if (user.role !== "ADMIN")
      throw new HttpError(403, "Administrator access required");
    const audit = (action: string, entityType: string, entityId: string) => ({
      actorId: user.id,
      action,
      entityType,
      entityId,
    });
    if (route === "admin/stats" && method === "GET") {
      const [
        total,
        available,
        sold,
        pending,
        drives,
        activity,
        statusCounts,
        sales,
      ] = await Promise.all([
        db().vehicle.count({ where: { status: { not: "ARCHIVED" } } }),
        db().vehicle.count({ where: { status: "AVAILABLE" } }),
        db().vehicle.count({ where: { status: "SOLD" } }),
        db().inquiry.count({ where: { status: "PENDING" } }),
        db().testDrive.count({ where: { status: "PENDING" } }),
        db().auditLog.findMany({
          take: 12,
          orderBy: { timestamp: "desc" },
          include: { actor: { select: { name: true } } },
        }),
        db().vehicle.groupBy({ by: ["status"], _count: true }),
        db().sale.aggregate({ _sum: { amount: true }, _count: true }),
      ]);
      return json({
        total,
        available,
        sold,
        pending,
        drives,
        activity,
        statusCounts,
        sales,
      });
    }
    if (route === "admin/vehicles" && method === "GET")
      return json(await inventory(req.nextUrl.searchParams, true));
    if (
      parts[1] === "vehicles" &&
      ["POST", "PATCH", "DELETE"].includes(method)
    ) {
      if (method === "DELETE") {
        if (!parts[2]) throw new HttpError(400, "Vehicle ID required");
        await db().$transaction([
          db().vehicle.update({
            where: { id: parts[2] },
            data: { status: "ARCHIVED" },
          }),
          db().auditLog.create({
            data: audit("ARCHIVED", "Vehicle", parts[2]),
          }),
        ]);
        return json({ ok: true });
      }
      const data = vehicleSchema.parse(await body(req));
      const item = await db().$transaction(async (tx) => {
        const payload = {
          ...data,
          currency: "USD",
          location: `${data.city}, ${data.state}`,
        };
        const vehicle =
          method === "POST"
            ? await tx.vehicle.create({
                data: {
                  ...payload,
                  slug: `${data.brand}-${data.model}-${data.year}-${randomUUID().slice(0, 8)}`
                    .toLowerCase()
                    .replace(/[^a-z0-9-]/g, "-"),
                },
              })
            : await tx.vehicle.update({
                where: { id: parts[2] || "" },
                data: payload,
              });
        await tx.auditLog.create({
          data: audit(
            method === "POST" ? "CREATED" : "UPDATED",
            "Vehicle",
            vehicle.id,
          ),
        });
        return vehicle;
      });
      return json({ item }, method === "POST" ? 201 : 200);
    }
    if (route === "admin/uploads" && method === "POST") {
      await rateLimit('admin-uploads', user.id, 60);
      const form = await new Response(await boundedBody(req, 11 * 1024 * 1024), { headers: { 'Content-Type': req.headers.get('content-type') || '' } }).formData(),
        file = form.get("file"),
        vehicleId = String(form.get("vehicleId") || ""),
        owner = form.get("owner") === "true";
      if (
        !(file instanceof File) ||
        file.size < 1 ||
        file.size > 10 * 1024 * 1024
      )
        throw new HttpError(400, "Choose an image up to 10 MB");
      const input = Buffer.from(await file.arrayBuffer());
      let output: Buffer;
      try {
        const image = sharp(input, { limitInputPixels: 40000000 });
        const meta = await image.metadata();
        if (!["jpeg", "png", "webp"].includes(meta.format || ""))
          throw new Error();
        output = await image
          .resize({
            width: 2000,
            height: 1500,
            fit: "inside",
            withoutEnlargement: true,
          })
          .jpeg({ quality: 85 })
          .toBuffer();
      } catch {
        throw new HttpError(400, "Upload a valid JPEG, PNG, or WebP image");
      }
      if (
        !owner &&
        !(await db().vehicle.findUnique({ where: { id: vehicleId } }))
      )
        throw new HttpError(404, "Vehicle not found");
      const key = randomUUID() + ".jpg";
      await mkdir(uploads(), { recursive: true });
      await writeFile(path.join(uploads(), key), output);
      if (owner)
        await db().setting.upsert({
          where: { id: "dealership" },
          create: { portraitKey: key },
          update: { portraitKey: key },
        });
      else {
        const sortOrder = await db().vehicleImage.count({
          where: { vehicleId },
        });
        await db().vehicleImage.create({
          data: {
            vehicleId,
            storageKey: key,
            altText: String(form.get("altText") || "Vehicle photograph").slice(
              0,
              200,
            ),
            sortOrder,
          },
        });
      }
      await db().auditLog.create({
        data: audit("UPLOADED", owner ? "Owner portrait" : "VehicleImage", key),
      });
      return json({ key }, 201);
    }
    if (parts[1] === "images" && parts[2] && method === "DELETE") {
      await db().$transaction([
        db().vehicleImage.delete({ where: { id: parts[2] } }),
        db().auditLog.create({
          data: audit("REMOVED", "VehicleImage", parts[2]),
        }),
      ]);
      return json({ ok: true });
    }
    if (["inquiries", "test-drives"].includes(parts[1])) {
      const drives = parts[1] === "test-drives";
      if (method === "GET") {
        const page = Math.max(
            1,
            parseInt(req.nextUrl.searchParams.get("page") || "1") || 1,
          ),
          q = (req.nextUrl.searchParams.get("q") || "").slice(0, 100),
          status = req.nextUrl.searchParams.get("status");
        const where = {
          ...(q
            ? {
                OR: [
                  {
                    customerName: { contains: q, mode: "insensitive" as const },
                  },
                  { email: { contains: q, mode: "insensitive" as const } },
                ],
              }
            : {}),
          ...(status &&
          ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].includes(status)
            ? { status: status as "PENDING" }
            : {}),
        };
        const query = {
          where,
          include: { vehicle: true },
          orderBy: { createdAt: "desc" as const },
          take: 30,
          skip: (page - 1) * 30,
        };
        const [items, total] = drives
          ? await Promise.all([
              db().testDrive.findMany(query),
              db().testDrive.count({ where }),
            ])
          : await Promise.all([
              db().inquiry.findMany(query),
              db().inquiry.count({ where }),
            ]);
        return json({ items, total, page, pages: Math.ceil(total / 30) });
      }
      if (method === "PATCH" && parts[2]) {
        const data = z
          .object({
            status: z.enum(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"]),
            internalNotes: z.string().max(4000).optional(),
          })
          .parse(await body(req));
        await db().$transaction(async (tx) => {
          if (drives)
            await tx.testDrive.update({
              where: { id: parts[2] },
              data: { status: data.status },
            });
          else await tx.inquiry.update({ where: { id: parts[2] }, data });
          await tx.auditLog.create({
            data: audit("STATUS_UPDATED", parts[1], parts[2]),
          });
        });
        return json({ ok: true });
      }
    }
    if (route === "admin/customers" && method === "GET") {
      const page = Math.max(
        1,
        parseInt(req.nextUrl.searchParams.get("page") || "1") || 1,
      );
      const [items, total] = await Promise.all([
        db().user.findMany({
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            active: true,
            phone: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          skip: (page - 1) * 30,
        }),
        db().user.count(),
      ]);
      return json({ items, total, page, pages: Math.ceil(total / 30) });
    }
    if (parts[1] === "customers" && parts[2] && method === "PATCH") {
      const data = z.object({ active: z.boolean() }).parse(await body(req));
      const target = await db().user.findUnique({ where: { id: parts[2] } });
      if (!target || target.role === "ADMIN")
        throw new HttpError(400, "Only customer accounts can be disabled here");
      await db().$transaction([
        db().user.update({ where: { id: target.id }, data }),
        db().session.deleteMany({ where: { userId: target.id } }),
        db().auditLog.create({
          data: audit("ACCOUNT_UPDATED", "User", target.id),
        }),
      ]);
      return json({ ok: true });
    }
    if (route === "admin/settings" && method === "PATCH") {
      const data = z
        .object({
          email: z.union([z.email(), z.literal("")]),
          phone: z.string().max(30),
          address: z.string().max(300),
          hours: z.string().max(300),
          biography: z.string().max(3000),
          whatsapp: z.string().regex(/^\d{10,15}$|^$/),
          showTestimonials: z.boolean(),
        })
        .parse(await body(req));
      await db().$transaction([
        db().setting.upsert({
          where: { id: "dealership" },
          create: data,
          update: data,
        }),
        db().auditLog.create({
          data: audit("UPDATED", "Setting", "dealership"),
        }),
      ]);
      return json({ ok: true });
    }
    if (route === "admin/testimonials") {
      if (method === "GET")
        return json({ items: await db().testimonial.findMany() });
      if (method === "POST") {
        const data = z
          .object({
            name: z.string().min(2).max(80),
            quote: z.string().min(10).max(1000),
            demo: z.boolean(),
          })
          .parse(await body(req));
        return json({ item: await db().testimonial.create({ data }) }, 201);
      }
    }
    if (parts[1] === "testimonials" && parts[2] && method === "DELETE") {
      await db().testimonial.delete({ where: { id: parts[2] } });
      return json({ ok: true });
    }
    if (route === "admin/sales") {
      if (method === "GET")
        return json({
          items: await db().sale.findMany({
            include: { vehicle: true },
            orderBy: { soldAt: "desc" },
            take: 100,
          }),
        });
      if (method === "POST") {
        const data = z
          .object({
            vehicleId: z.string().min(1),
            amount: z.number().int().positive().max(2000000000),
            soldAt: z.iso.datetime(),
            notes: z.string().max(2000),
          })
          .parse(await body(req));
        await db().$transaction(async (tx) => {
          await tx.sale.create({
            data: { ...data, soldAt: new Date(data.soldAt) },
          });
          await tx.vehicle.update({
            where: { id: data.vehicleId },
            data: { status: "SOLD" },
          });
          await tx.auditLog.create({
            data: audit("SALE_RECORDED", "Vehicle", data.vehicleId),
          });
        });
        return json({ ok: true }, 201);
      }
    }
    throw new HttpError(404, "Endpoint not found");
  } catch (error) {
    if (error instanceof HttpError)
      return json({ error: error.message }, error.status);
    if (error instanceof z.ZodError)
      return json(
        {
          error: error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        },
        400,
      );
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        return json(
          { error: "A record with these unique details already exists" },
          409,
        );
      if (error.code === "P2025")
        return json({ error: "Record not found" }, 404);
      if (error.code === "P2034")
        return json(
          { error: "Inventory changed. Please retry your request." },
          409,
        );
    }
    console.error("AutoLux request failed", {
      fingerprint: createHash("sha256")
        .update(error instanceof Error ? error.name : "unknown")
        .digest("hex")
        .slice(0, 8),
    });
    return json(
      {
        error:
          "Service temporarily unavailable. No successful action is confirmed. Please try again.",
      },
      503,
    );
  }
}
export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
