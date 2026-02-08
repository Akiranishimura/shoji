import { networkInterfaces } from "node:os";
import app from "./app";
import { serverToken } from "./auth/token";
import { createWebSocketHandler, validateUpgrade } from "./ws/handler";

// @ts-ignore - qrcode-terminal has no types
import qrcode from "qrcode-terminal";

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

function getLocalIP(): string {
  const interfaces = networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) {
        return iface.address;
      }
    }
  }
  return "127.0.0.1";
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

const localIP = getLocalIP();
const isDev = process.env.SHOJI_DEV === "1";
const displayPort = isDev ? 5173 : server.port;
const accessURL = `http://${localIP}:${displayPort}?token=${serverToken}`;

console.log("");
console.log("  Shoji - tmux Web UI");
console.log("  ────────────────────────────────");
if (isDev) {
  console.log(`  Vite:    http://localhost:5173`);
  console.log(`  Server:  http://localhost:${server.port}`);
  console.log(`  Network: http://${localIP}:5173`);
} else {
  console.log(`  Local:   http://localhost:${server.port}`);
  console.log(`  Network: http://${localIP}:${server.port}`);
}
console.log("");
console.log("  Scan QR code to connect:");
console.log("");

qrcode.generate(accessURL, { small: true }, (code: string) => {
  console.log(
    code
      .split("\n")
      .map((line: string) => "  " + line)
      .join("\n"),
  );
  console.log("");
  console.log(`  URL: ${accessURL}`);
  console.log("");
});
