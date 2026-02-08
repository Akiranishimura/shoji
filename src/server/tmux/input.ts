import type { SpecialKey } from "../../shared/protocol";

const SPECIAL_KEY_MAP: Record<SpecialKey, string> = {
  Enter: "Enter",
  Tab: "Tab",
  Escape: "Escape",
  Backspace: "BSpace",
  Delete: "DC",
  Up: "Up",
  Down: "Down",
  Left: "Left",
  Right: "Right",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
};

// Per-pane state: command queue + input buffer for batching
interface PaneState {
  queue: Promise<void>;
  pendingInput: string;
  flushTimer: ReturnType<typeof setTimeout> | null;
}

const BATCH_INTERVAL_MS = 12;

const paneStates = new Map<string, PaneState>();

function getState(paneId: string): PaneState {
  let s = paneStates.get(paneId);
  if (!s) {
    s = { queue: Promise.resolve(), pendingInput: "", flushTimer: null };
    paneStates.set(paneId, s);
  }
  return s;
}

function enqueue(paneId: string, fn: () => Promise<void>): void {
  const s = getState(paneId);
  s.queue = s.queue.then(fn, fn);
}

// Flush buffered literal input into the queue as a single tmux call
function flushInput(paneId: string): void {
  const s = getState(paneId);
  if (s.flushTimer) {
    clearTimeout(s.flushTimer);
    s.flushTimer = null;
  }
  if (s.pendingInput) {
    const data = s.pendingInput;
    s.pendingInput = "";
    enqueue(paneId, () => runTmux(["send-keys", "-t", paneId, "-l", "--", data]));
  }
}

async function runTmux(args: string[]): Promise<void> {
  const proc = Bun.spawn(["tmux", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    console.error(`[tmux] command failed: tmux ${args.join(" ")} -> ${stderr.trim()}`);
  }
}

export function sendKeys(paneId: string, data: string): void {
  const s = getState(paneId);
  s.pendingInput += data;
  if (!s.flushTimer) {
    s.flushTimer = setTimeout(() => flushInput(paneId), BATCH_INTERVAL_MS);
  }
}

export function sendSpecialKey(paneId: string, key: SpecialKey): void {
  const keyName = SPECIAL_KEY_MAP[key];
  if (!keyName) {
    console.error(`[tmux] Unknown special key: ${key}`);
    return;
  }
  // Flush pending input first to preserve ordering
  flushInput(paneId);
  enqueue(paneId, () => runTmux(["send-keys", "-t", paneId, keyName]));
}

export function sendControlKey(paneId: string, char: string): void {
  flushInput(paneId);
  enqueue(paneId, () => runTmux(["send-keys", "-t", paneId, `C-${char}`]));
}
