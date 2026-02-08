import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [
    {
      name: "debug-middleware",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          if (req.url?.startsWith("/api")) {
            console.log("[DEBUG MW] /api request:", req.url);
          }
          next();
        });
      },
    },
    react(),
    tailwindcss(),
  ],
  root: "src/client",
  build: {
    outDir: "../../dist/client",
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      "@shared": path.resolve(__dirname, "src/shared"),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3274",
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on("proxyReq", (_proxyReq, req) => {
            console.log("[PROXY] ->", req.url);
          });
        },
      },
      "/ws": {
        target: "ws://127.0.0.1:3274",
        ws: true,
      },
    },
  },
});
