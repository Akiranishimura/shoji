import path from "node:path";
import { existsSync } from "node:fs";
import { Hono } from "hono";
import api from "./routes/api";
import { authMiddleware } from "./auth/middleware";
import { serverToken } from "./auth/token";

const app = new Hono();

// Apply auth middleware to API routes
app.use("/api/*", authMiddleware(serverToken));
app.route("/", api);

// Resolve client directory:
// When running from source (bun src/server/index.ts), import.meta.dir = .../src/server
//   → dist/client is at ../../dist/client
// When running from dist (bun dist/server/index.js), import.meta.dir = .../dist/server
//   → client is at ../client
const distClientDir = path.join(import.meta.dir, "../../dist/client");
const siblingClientDir = path.join(import.meta.dir, "../client");
const clientDir = existsSync(path.join(distClientDir, "index.html"))
  ? distClientDir
  : siblingClientDir;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

app.get("/*", async (c) => {
  const reqPath = new URL(c.req.url).pathname;

  // Try to serve the exact file
  const filePath = path.join(clientDir, reqPath);
  const file = Bun.file(filePath);

  if (await file.exists()) {
    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    return new Response(file, {
      headers: { "Content-Type": contentType },
    });
  }

  // SPA fallback - serve index.html for client-side routing
  const indexFile = Bun.file(path.join(clientDir, "index.html"));
  if (await indexFile.exists()) {
    return new Response(indexFile, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return c.text("Not Found", 404);
});

export default app;
