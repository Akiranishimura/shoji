import type { ServerWebSocket } from "bun";
import type { ClientMessage } from "../../shared/protocol";
import { sendKeys, sendSpecialKey, sendControlKey } from "../tmux/input";
import { resizePane } from "../tmux/client";
import { validateToken } from "../auth/token";
import { PaneStreamManager } from "./pane-stream";

export const paneStreamManager = new PaneStreamManager();

function handleMessage(ws: ServerWebSocket<unknown>, raw: string): void {
  let msg: ClientMessage;

  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    ws.send(JSON.stringify({ type: "error", message: "Invalid JSON" }));
    return;
  }

  switch (msg.type) {
    case "subscribe":
      paneStreamManager.subscribe(msg.paneId, ws);
      break;

    case "unsubscribe":
      paneStreamManager.unsubscribe(msg.paneId, ws);
      break;

    case "input":
      paneStreamManager.resetScroll(msg.paneId);
      sendKeys(msg.paneId, msg.data).catch(() => {});
      break;

    case "specialKey":
      paneStreamManager.resetScroll(msg.paneId);
      sendSpecialKey(msg.paneId, msg.key).catch(() => {});
      break;

    case "controlKey":
      paneStreamManager.resetScroll(msg.paneId);
      sendControlKey(msg.paneId, msg.char).catch(() => {});
      break;

    case "resize":
      paneStreamManager.updatePaneSize(msg.paneId, msg.cols, msg.rows);
      resizePane(msg.paneId, msg.cols, msg.rows).catch(() => {});
      break;

    case "scroll":
      paneStreamManager.scrollPane(msg.paneId, msg.direction, msg.lines);
      break;

    default:
      ws.send(
        JSON.stringify({ type: "error", message: "Unknown message type" }),
      );
  }
}

export function createWebSocketHandler(expectedToken: string) {
  return {
    open(ws: ServerWebSocket<unknown>) {
      // Token validation happens during upgrade, so open is a no-op
    },

    message(ws: ServerWebSocket<unknown>, message: string | Buffer) {
      const raw = typeof message === "string" ? message : message.toString();
      handleMessage(ws, raw);
    },

    close(ws: ServerWebSocket<unknown>) {
      paneStreamManager.removeConnection(ws);
    },
  };
}

export function validateUpgrade(
  req: Request,
  expectedToken: string,
): boolean {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  if (!token || !validateToken(token, expectedToken)) {
    return false;
  }

  return true;
}
