import { Hono } from "hono";
import { listPanes, capturePane } from "../tmux/client";

const api = new Hono();

api.get("/api/sessions", async (c) => {
  try {
    const panes = await listPanes();

    const sessionMap = new Map<
      string,
      { name: string; windows: Map<number, { index: number; name: string; panes: typeof panes }> }
    >();

    for (const pane of panes) {
      let session = sessionMap.get(pane.sessionName);
      if (!session) {
        session = { name: pane.sessionName, windows: new Map() };
        sessionMap.set(pane.sessionName, session);
      }

      let window = session.windows.get(pane.windowIndex);
      if (!window) {
        window = { index: pane.windowIndex, name: pane.windowName, panes: [] };
        session.windows.set(pane.windowIndex, window);
      }

      window.panes.push(pane);
    }

    const sessions = Array.from(sessionMap.values()).map((session) => ({
      name: session.name,
      windows: Array.from(session.windows.values()).map((window) => ({
        index: window.index,
        name: window.name,
        panes: window.panes,
      })),
    }));

    return c.json({ sessions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return c.json({ error: message }, 500);
  }
});

api.get("/api/panes/:id/preview", async (c) => {
  try {
    // Hono already decodes the param, but pane IDs like %0 may come double-encoded
    const raw = c.req.param("id");
    const paneId = raw.startsWith("%") ? raw : `%${raw}`;
    const content = await capturePane(paneId);
    // Strip ANSI escapes for plain text preview
    const plain = content.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "");
    // Get last non-empty lines for preview
    const lines = plain.split("\n");
    const nonEmpty = lines.filter((l) => l.trim().length > 0);
    const preview = nonEmpty.slice(-8).join("\n");
    return c.json({ paneId, preview });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return c.json({ error: message }, 500);
  }
});

export default api;
