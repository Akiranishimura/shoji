import type { PaneInfo } from "../../shared/protocol";

export async function listPanes(): Promise<PaneInfo[]> {
  const format = [
    "#{session_name}",
    "#{window_index}",
    "#{window_name}",
    "#{pane_index}",
    "#{pane_id}",
    "#{pane_width}",
    "#{pane_height}",
    "#{pane_active}",
    "#{pane_current_command}",
  ].join("|");

  const proc = Bun.spawn(["tmux", "list-panes", "-a", "-F", format], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const text = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`tmux list-panes failed: ${stderr.trim()}`);
  }

  const lines = text.trim().split("\n").filter(Boolean);

  return lines.map((line) => {
    const parts = line.split("|");
    return {
      id: parts[4],
      sessionName: parts[0],
      windowIndex: parseInt(parts[1], 10),
      windowName: parts[2],
      paneIndex: parseInt(parts[3], 10),
      cols: parseInt(parts[5], 10),
      rows: parseInt(parts[6], 10),
      active: parts[7] === "1",
      currentCommand: parts[8],
    };
  });
}

export async function capturePane(paneId: string): Promise<string> {
  const proc = Bun.spawn(
    ["tmux", "capture-pane", "-e", "-p", "-t", paneId],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  const text = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`tmux capture-pane failed: ${stderr.trim()}`);
  }

  return text;
}

export async function capturePaneHistory(paneId: string): Promise<string> {
  const proc = Bun.spawn(
    ["tmux", "capture-pane", "-e", "-p", "-t", paneId, "-S", "-"],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  const text = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`tmux capture-pane history failed: ${stderr.trim()}`);
  }

  const lines = text.split('\n').map(line => line.trimEnd());
  while (lines.length > 0 && lines[lines.length - 1] === '') {
    lines.pop();
  }
  return lines.join('\n');
}

export async function resizePane(
  paneId: string,
  cols: number,
  rows: number,
): Promise<void> {
  // Count panes in the window to decide the resize strategy.
  //   - Single-pane window: resize-pane is a no-op (constrained by window),
  //     so we must use resize-window.
  //   - Multi-pane window:  use resize-pane only to avoid disturbing other
  //     clients (e.g. Ghostty) that share the window size.
  const countProc = Bun.spawn(
    ["tmux", "list-panes", "-t", paneId, "-F", "x"],
    { stdout: "pipe", stderr: "pipe" },
  );
  const countText = await new Response(countProc.stdout).text();
  await countProc.exited;
  const paneCount = countText.trim().split("\n").length;

  if (paneCount <= 1) {
    const proc = Bun.spawn(
      ["tmux", "resize-window", "-t", paneId, "-x", String(cols), "-y", String(rows)],
      { stdout: "pipe", stderr: "pipe" },
    );
    await proc.exited;
  } else {
    const proc = Bun.spawn(
      ["tmux", "resize-pane", "-t", paneId, "-x", String(cols), "-y", String(rows)],
      { stdout: "pipe", stderr: "pipe" },
    );
    await proc.exited;
  }
}

export async function capturePaneWithCursor(
  paneId: string,
): Promise<{ content: string; cursorX: number; cursorY: number }> {
  const [contentResult, cursorResult] = await Promise.all([
    (async () => {
      const args = ["tmux", "capture-pane", "-e", "-p", "-t", paneId];
      const proc = Bun.spawn(args, { stdout: "pipe", stderr: "pipe" });
      const text = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;
      if (exitCode !== 0) throw new Error(`tmux capture-pane failed: ${stderr.trim()}`);
      // Strip trailing whitespace from each line to prevent xterm.js auto-wrap
      // (capture-pane pads lines with spaces to the full pane width).
      // Also remove the final trailing newline to prevent an extra scroll
      // that shifts cursor position by 1 row.
      const lines = text.split('\n').map(line => line.trimEnd());
      while (lines.length > 0 && lines[lines.length - 1] === '') {
        lines.pop();
      }
      return lines.join('\n');
    })(),
    (async () => {
      const format = "#{cursor_x}|#{cursor_y}";
      const proc = Bun.spawn(
        ["tmux", "display-message", "-t", paneId, "-p", format],
        { stdout: "pipe", stderr: "pipe" },
      );
      const text = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;
      if (exitCode !== 0) throw new Error(`tmux display-message failed: ${stderr.trim()}`);
      const [x, y] = text.trim().split("|").map(Number);
      return { cursorX: x, cursorY: y };
    })(),
  ]);

  return {
    content: contentResult,
    cursorX: cursorResult.cursorX,
    cursorY: cursorResult.cursorY,
  };
}

export async function getPaneSize(
  paneId: string,
): Promise<{ cols: number; rows: number }> {
  const format = "#{pane_width}|#{pane_height}";
  const proc = Bun.spawn(
    ["tmux", "list-panes", "-a", "-F", format, "-f", `#{pane_id}==${paneId}`],
    {
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  const text = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`tmux get pane size failed: ${stderr.trim()}`);
  }

  const line = text.trim();
  if (!line) {
    throw new Error(`Pane ${paneId} not found`);
  }

  const [cols, rows] = line.split("|").map(Number);
  return { cols, rows };
}
