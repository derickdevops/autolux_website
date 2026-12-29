import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./auth";
export const imageInclude = {
  images: { orderBy: { sortOrder: "asc" as const } },
};
export function inventoryQuery(p: URLSearchParams, admin = false) {
  const where: Prisma.VehicleWhereInput = admin
    ? {}
    : { status: { not: "ARCHIVED" } };
  const q = p.get("q")?.trim().slice(0, 100);
  if (q)
    where.OR = ["brand", "model", "trim", "city"].map((k) => ({
      [k]: { contains: q, mode: "insensitive" },
    }));
  for (const key of [
    "brand",
    "model",
    "transmission",
    "fuelType",
    "bodyType",
    "condition",
    "color",
    "state",
    "city",
  ] as const)
    if (p.get(key))
      where[key] = { equals: p.get(key)!.slice(0, 100), mode: "insensitive" };
  const status = p.get("status");
  if (
    status &&
    ["AVAILABLE", "RESERVED", "SOLD", ...(admin ? ["ARCHIVED"] : [])].includes(
      status,
    )
  )
    where.status = status as "AVAILABLE";
  if (p.get("featured") === "true") where.featured = true;
  for (const [field, min, max, factor] of [
    ["price", "minPrice", "maxPrice", 100],
    ["year", "minYear", "maxYear", 1],
    ["mileage", "minMileage", "maxMileage", 1],
  ] as const) {
    const range: { gte?: number; lte?: number } = {};
    for (const [param, operator] of [
      [min, "gte"],
      [max, "lte"],
    ] as const)
      if (p.has(param) && p.get(param) !== "") {
        const value = Number(p.get(param));
        if (!Number.isFinite(value) || value < 0 || value * factor > 2000000000)
          throw new HttpError(400, "Invalid numeric filter");
        range[operator] = Math.round(value * factor);
      }
    if (Object.keys(range).length) where[field] = range;
  }
  if (p.get("new") === "true")
    where.createdAt = { gte: new Date(Date.now() - 30 * 86400000) };
  const orders: Record<string, Prisma.VehicleOrderByWithRelationInput[]> = {
    newest: [{ createdAt: "desc" }, { id: "asc" }],
    "price-low": [{ price: "asc" }, { id: "asc" }],
    "price-high": [{ price: "desc" }, { id: "asc" }],
    mileage: [{ mileage: "asc" }, { id: "asc" }],
    year: [{ year: "desc" }, { id: "asc" }],
  };
  const page = Math.max(
    1,
    Math.min(10000, parseInt(p.get("page") || "1") || 1),
  );
  const take = 9;
  return {
    where,
    orderBy: orders[p.get("sort") || "newest"] || orders.newest,
    skip: (page - 1) * take,
    take,
    page,
  };
}
export async function inventory(p: URLSearchParams, admin = false) {
  const { page, ...query } = inventoryQuery(p, admin);
  const [items, total, facets] = await Promise.all([
    db().vehicle.findMany({ ...query, include: imageInclude }),
    db().vehicle.count({ where: query.where }),
    db().vehicle.findMany({
      where: { status: { not: "ARCHIVED" } },
      select: {
        brand: true,
        model: true,
        city: true,
        state: true,
        color: true,
      },
      distinct: ["brand", "model", "city", "state", "color"],
      take: 500,
    }),
  ]);
  return { items, total, page, pages: Math.ceil(total / query.take), facets };
}
