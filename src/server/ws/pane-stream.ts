import type { ServerWebSocket } from "bun";
import type { ServerMessage, PaneInfo } from "../../shared/protocol";
import { capturePaneWithCursor, capturePaneHistory, listPanes } from "../tmux/client";

interface PaneEntry {
  subscribers: Set<ServerWebSocket<unknown>>;
  lastContent: string;
  interval: Timer;
}

export class PaneStreamManager {
  private panes = new Map<string, PaneEntry>();
  private paneSizes = new Map<string, { cols: number; rows: number }>();
  private paneListInterval: Timer | null = null;

  constructor() {
    this.startPaneListPolling();
  }

  subscribe(paneId: string, ws: ServerWebSocket<unknown>): void {
    let entry = this.panes.get(paneId);

    if (!entry) {
      entry = {
        subscribers: new Set(),
        lastContent: "",
        interval: setInterval(() => this.pollPane(paneId), 100),
      };
      this.panes.set(paneId, entry);
    }

    entry.subscribers.add(ws);

    // Send full scrollback history to the newly subscribing client
    this.sendHistory(paneId, ws);
  }

  unsubscribe(paneId: string, ws: ServerWebSocket<unknown>): void {
    const entry = this.panes.get(paneId);
    if (!entry) return;

    entry.subscribers.delete(ws);

    if (entry.subscribers.size === 0) {
      clearInterval(entry.interval);
      this.panes.delete(paneId);
    }
  }

  removeConnection(ws: ServerWebSocket<unknown>): void {
    for (const [paneId, entry] of this.panes) {
      entry.subscribers.delete(ws);

      if (entry.subscribers.size === 0) {
        clearInterval(entry.interval);
        this.panes.delete(paneId);
      }
    }
  }

  destroy(): void {
    for (const [, entry] of this.panes) {
      clearInterval(entry.interval);
    }
    this.panes.clear();

    if (this.paneListInterval) {
      clearInterval(this.paneListInterval);
      this.paneListInterval = null;
    }
  }

  private async sendHistory(paneId: string, ws: ServerWebSocket<unknown>): Promise<void> {
    try {
      const content = await capturePaneHistory(paneId);
      const message: ServerMessage = {
        type: "paneHistory",
        paneId,
        content,
      };
      ws.send(JSON.stringify(message));
    } catch {
      // Pane may have been closed
    }
  }

  private async pollPane(paneId: string): Promise<void> {
    const entry = this.panes.get(paneId);
    if (!entry || entry.subscribers.size === 0) return;

    try {
      const size = this.paneSizes.get(paneId) ?? { cols: 80, rows: 24 };
      const { content, cursorX, cursorY } = await capturePaneWithCursor(paneId);

      if (content === entry.lastContent) return;

      entry.lastContent = content;

      const message: ServerMessage = {
        type: "paneContent",
        paneId,
        content,
        cols: size.cols,
        rows: size.rows,
        cursorX,
        cursorY,
      };

      const data = JSON.stringify(message);

      for (const ws of entry.subscribers) {
        ws.send(data);
      }
    } catch {
      // Pane may have been closed; silently ignore
    }
  }

  private startPaneListPolling(): void {
    this.paneListInterval = setInterval(() => this.refreshPaneSizes(), 2000);
    // Run immediately on startup
    this.refreshPaneSizes();
  }

  updatePaneSize(paneId: string, cols: number, rows: number): void {
    this.paneSizes.set(paneId, { cols, rows });
  }

  private async refreshPaneSizes(): Promise<void> {
    try {
      const panes: PaneInfo[] = await listPanes();

      for (const pane of panes) {
        this.paneSizes.set(pane.id, { cols: pane.cols, rows: pane.rows });
      }
    } catch {
      // tmux may not be running; silently ignore
    }
  }
}
