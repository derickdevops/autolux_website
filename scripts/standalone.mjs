import { cp, mkdir } from "node:fs/promises";
await mkdir(".next/standalone/.next", { recursive: true });
await cp("public", ".next/standalone/public", { recursive: true });
await cp(".next/static", ".next/standalone/.next/static", { recursive: true });
// Native image packages include runtime libraries that file tracing can omit.
await cp("node_modules/@img", ".next/standalone/node_modules/@img", { recursive: true });
console.log("Standalone public and static assets prepared.");
