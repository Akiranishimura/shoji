// Client → Server messages
export type ClientMessage =
  | { type: "subscribe"; paneId: string }
  | { type: "unsubscribe"; paneId: string }
  | { type: "input"; paneId: string; data: string }
  | { type: "specialKey"; paneId: string; key: SpecialKey }
  | { type: "controlKey"; paneId: string; char: string }
  | { type: "resize"; paneId: string; cols: number; rows: number }
  | { type: "scroll"; paneId: string; direction: "up" | "down"; lines: number };

// Server → Client messages
export type ServerMessage =
  | { type: "paneContent"; paneId: string; content: string; cols: number; rows: number; cursorX: number; cursorY: number }
  | { type: "paneList"; panes: PaneInfo[] }
  | { type: "error"; message: string };

export type SpecialKey =
  | "Enter"
  | "Tab"
  | "Escape"
  | "Backspace"
  | "Delete"
  | "Up"
  | "Down"
  | "Left"
  | "Right"
  | "Home"
  | "End"
  | "PageUp"
  | "PageDown";

export interface PaneInfo {
  id: string; // e.g. "%0"
  sessionName: string;
  windowIndex: number;
  windowName: string;
  paneIndex: number;
  cols: number;
  rows: number;
  active: boolean;
  currentCommand: string;
}
