import app from "./app";
import { serverToken } from "./auth/token";
import { printStartup } from "./qr-selector";
import { createWebSocketHandler, validateUpgrade } from "./ws/handler";

function parseArgs(): { port: number; host: string } {
  const args = process.argv.slice(2);
  let port = 3274;
  let host = "0.0.0.0";

  for (let i = 0; i < args.length; i++) {
    if ((args[i] === "-p" || args[i] === "--port") && args[i + 1]) {
      port = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === "--host" && args[i + 1]) {
      host = args[i + 1];
      i++;
    }
  }

  return { port, host };
}

const { port, host } = parseArgs();

const wsHandler = createWebSocketHandler(serverToken);

const server = Bun.serve({
  port,
  hostname: host,
  fetch(req: Request, server: any): Response | undefined {
    const url = new URL(req.url);

    // Handle WebSocket upgrade
    if (url.pathname === "/ws") {
      if (!validateUpgrade(req, serverToken)) {
        return new Response("Unauthorized", { status: 401 });
      }
      const success = server.upgrade(req);
      if (success) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    // Handle regular HTTP requests via Hono
    return app.fetch(req) as any;
  },
  websocket: wsHandler,
});

const isDev = process.env.SHOJI_DEV === "1";
const displayPort = isDev ? 5173 : server.port!;

printStartup(displayPort, serverToken, isDev);
