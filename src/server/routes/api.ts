import { Hono } from "hono";
import { listPanes } from "../tmux/client";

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

export default api;
