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
