import path from "node:path";
import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import api from "./routes/api";
import { authMiddleware } from "./auth/middleware";
import { serverToken } from "./auth/token";

const app = new Hono();

// Apply auth middleware to API routes
app.use("/api/*", authMiddleware(serverToken));
app.route("/", api);

// Serve static client files
const clientDir = path.join(import.meta.dir, "../client");

app.use(
  "/*",
  serveStatic({
    root: clientDir,
    rewriteRequestPath: (p) => p,
  }),
);

// SPA fallback - serve index.html for client-side routing
app.use(
  "/*",
  serveStatic({
    root: clientDir,
    rewriteRequestPath: () => "/index.html",
  }),
);

export default app;
