import type { MiddlewareHandler } from "hono";
import { validateToken } from "./token";

export function authMiddleware(expectedToken: string): MiddlewareHandler {
  return async (c, next) => {
    const url = new URL(c.req.url);
    const queryToken = url.searchParams.get("token");

    const authHeader = c.req.header("Authorization");
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    const token = queryToken ?? bearerToken;

    if (!token || !validateToken(token, expectedToken)) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    await next();
  };
}
