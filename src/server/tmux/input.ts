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

async function runTmux(args: string[]): Promise<void> {
  const proc = Bun.spawn(["tmux", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`tmux send-keys failed: ${stderr.trim()}`);
  }
}

export async function sendKeys(paneId: string, data: string): Promise<void> {
  await runTmux(["send-keys", "-t", paneId, "-l", "--", data]);
}

export async function sendSpecialKey(
  paneId: string,
  key: SpecialKey,
): Promise<void> {
  const keyName = SPECIAL_KEY_MAP[key];
  if (!keyName) {
    throw new Error(`Unknown special key: ${key}`);
  }
  await runTmux(["send-keys", "-t", paneId, keyName]);
}

export async function sendControlKey(
  paneId: string,
  char: string,
): Promise<void> {
  await runTmux(["send-keys", "-t", paneId, `C-${char}`]);
}
