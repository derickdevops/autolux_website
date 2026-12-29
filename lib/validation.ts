import { z } from "zod";
export const email = z
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
export const password = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(128);
export const phone = z
  .string()
  .max(30)
  .refine(
    (v) =>
      /^\+?1?[\s().-]*\d[\d\s().-]{8,20}$/.test(v) &&
      v.replace(/\D/g, "").length >= 10,
    "Enter a US phone number",
  );
export const states = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
  "DC",
];
export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email,
    password,
    phone: phone.optional(),
  })
  .strict();
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});
export const vehicleSchema = z.object({
  brand: z.string().trim().min(1).max(50),
  model: z.string().trim().min(1).max(70),
  trim: z.string().max(80).default(""),
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear() + 2),
  price: z.number().int().min(100).max(2000000000),
  mileage: z.number().int().min(0).max(2000000),
  mpg: z.number().int().min(1).max(200).nullable().optional(),
  transmission: z.enum(["Automatic", "Manual"]),
  fuelType: z.enum([
    "Gasoline",
    "Diesel",
    "Electric",
    "Hybrid",
    "Plug-in Hybrid",
  ]),
  bodyType: z.enum([
    "SUV",
    "Sedan",
    "Coupe",
    "Truck",
    "Convertible",
    "Wagon",
    "Hatchback",
    "Van",
  ]),
  condition: z.enum(["New", "Used", "Certified Pre-Owned"]),
  color: z.string().trim().min(1).max(40),
  interiorColor: z.string().max(40).default(""),
  engine: z.string().max(100),
  drivetrain: z.enum(["AWD", "FWD", "RWD", "4WD"]),
  seats: z.number().int().min(1).max(15),
  vin: z
    .string()
    .regex(/^[A-HJ-NPR-Z0-9]{17}$/, "VIN must contain 17 valid characters")
    .nullable()
    .optional(),
  description: z.string().trim().min(20).max(6000),
  features: z.array(z.string().trim().min(1).max(80)).max(40),
  city: z.string().trim().min(2).max(80),
  state: z.string().refine((v) => states.includes(v), "Choose a US state"),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  status: z.enum(["AVAILABLE", "RESERVED", "SOLD", "ARCHIVED"]),
  featured: z.boolean(),
  demo: z.boolean().default(false),
});
export const requestSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  email,
  phone,
  vehicleId: z.string().max(100).optional(),
  message: z.string().trim().min(10).max(4000),
  kind: z
    .enum(["INFORMATION", "QUOTE", "FINANCING", "CONTACT"])
    .default("INFORMATION"),
});
export const driveSchema = requestSchema.extend({
  vehicleId: z.string().min(1).max(100),
  requestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  requestedTime: z.enum([
    "09:00",
    "10:00",
    "11:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
  ]),
});
export function validDate(value: string) {
  const date = new Date(value + "T12:00:00Z");
  const today = new Date().toISOString().slice(0, 10);
  const last = new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10);
  return (
    !isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === value &&
    value >= today &&
    value <= last
  );
}
export function dollars(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(cents / 100);
}
export function monthlyPayment(
  cents: number,
  down: number,
  apr: number,
  months: number,
) {
  const principal = Math.max(0, cents / 100 - down),
    r = apr / 1200;
  return r === 0
    ? principal / months
    : (principal * r) / (1 - Math.pow(1 + r, -months));
}
