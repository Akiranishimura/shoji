import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import type { PaneInfo, ServerMessage } from "@shared/protocol";

interface SessionTree {
  name: string;
  windows: {
    index: number;
    name: string;
    panes: PaneInfo[];
  }[];
}

interface PaneListProps {
  token: string | null;
  lastMessage?: ServerMessage | null;
}

export default function PaneList({ token, lastMessage }: PaneListProps) {
  const [sessions, setSessions] = useState<SessionTree[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [expandedWindows, setExpandedWindows] = useState<Set<string>>(new Set());
  const [previews, setPreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!token) return;

    async function fetchSessions() {
      try {
        const res = await fetch(`/api/sessions?token=${encodeURIComponent(token!)}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.sessions) {
          setSessions(data.sessions);
          // Auto-expand all sessions
          setExpandedSessions(new Set(data.sessions.map((s: SessionTree) => s.name)));
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    }

    fetchSessions();
  }, [token]);

  useEffect(() => {
    if (lastMessage && lastMessage.type === "paneList") {
      // Rebuild tree from flat pane list
      const map = new Map<string, Map<number, { index: number; name: string; panes: PaneInfo[] }>>();
      for (const pane of lastMessage.panes) {
        if (!map.has(pane.sessionName)) map.set(pane.sessionName, new Map());
        const wins = map.get(pane.sessionName)!;
        if (!wins.has(pane.windowIndex)) {
          wins.set(pane.windowIndex, { index: pane.windowIndex, name: pane.windowName, panes: [] });
        }
        wins.get(pane.windowIndex)!.panes.push(pane);
      }
      const tree: SessionTree[] = Array.from(map.entries()).map(([name, wins]) => ({
        name,
        windows: Array.from(wins.values()),
      }));
      setSessions(tree);
      setLoading(false);
    }
  }, [lastMessage]);

  const fetchPreview = useCallback(
    async (paneId: string) => {
      if (!token || previews[paneId] !== undefined) return;
      try {
        const res = await fetch(
          `/api/panes/${encodeURIComponent(paneId)}/preview?token=${encodeURIComponent(token)}`,
        );
        if (res.ok) {
          const data = await res.json();
          setPreviews((p) => ({ ...p, [paneId]: data.preview }));
        }
      } catch {
        // ignore
      }
    },
    [token, previews],
  );

  const toggleSession = (name: string) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const toggleWindow = (key: string, panes: PaneInfo[]) => {
    setExpandedWindows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
        // Fetch previews for panes when expanding
        for (const p of panes) fetchPreview(p.id);
      }
      return next;
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-400">
        <div className="text-center">
          <div className="inline-block w-5 h-5 border-2 border-neutral-600 border-t-neutral-300 rounded-full animate-spin mb-2" />
          <p className="text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-400">
        <p className="text-sm">Error: {error}</p>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-400">
        <p className="text-sm">No tmux sessions found. Is tmux running?</p>
      </div>
    );
  }

  return (
    <div className="overflow-y-auto h-full p-3">
      <div className="space-y-1">
        {sessions.map((session) => {
          const isSessionExpanded = expandedSessions.has(session.name);
          const totalPanes = session.windows.reduce((n, w) => n + w.panes.length, 0);

          return (
            <div key={session.name}>
              {/* Session row */}
              <button
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg hover:bg-neutral-800 active:bg-neutral-700 transition-colors text-left"
                onClick={() => toggleSession(session.name)}
              >
                <ChevronIcon expanded={isSessionExpanded} />
                <SessionIcon />
                <span className="text-white font-medium text-sm flex-1 truncate">
                  {session.name}
                </span>
                <span className="text-neutral-500 text-xs">
                  {session.windows.length}w {totalPanes}p
                </span>
              </button>

              {/* Windows */}
              {isSessionExpanded && (
                <div className="ml-4 space-y-0.5">
                  {session.windows.map((win) => {
                    const winKey = `${session.name}:${win.index}`;
                    const isWinExpanded = expandedWindows.has(winKey);

                    return (
                      <div key={winKey}>
                        {/* Window row */}
                        <button
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-neutral-800 active:bg-neutral-700 transition-colors text-left"
                          onClick={() => toggleWindow(winKey, win.panes)}
                        >
                          <ChevronIcon expanded={isWinExpanded} />
                          <WindowIcon />
                          <span className="text-neutral-200 text-sm flex-1 truncate">
                            {win.name}
                          </span>
                          <span className="text-neutral-500 text-xs">
                            :{win.index}
                          </span>
                          <span className="text-neutral-600 text-xs">
                            {win.panes.length}p
                          </span>
                        </button>

                        {/* Panes */}
                        {isWinExpanded && (
                          <div className="ml-4 space-y-1 py-1">
                            {win.panes.map((pane) => (
                              <PaneCard
                                key={pane.id}
                                pane={pane}
                                token={token}
                                preview={previews[pane.id]}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PaneCard({
  pane,
  token,
  preview,
}: {
  pane: PaneInfo;
  token: string | null;
  preview?: string;
}) {
  return (
    <Link
      to={`/pane/${encodeURIComponent(pane.id)}?token=${encodeURIComponent(token ?? "")}`}
      className="block rounded-lg bg-neutral-800/80 hover:bg-neutral-750 active:bg-neutral-700 transition-colors no-underline overflow-hidden border border-neutral-700/50"
    >
      <div className="px-3 py-2 flex items-center gap-2">
        <PaneIcon />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-200 text-sm font-mono">
              {pane.id}
            </span>
            {pane.active && (
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400" />
            )}
            <span className="text-neutral-500 text-xs">
              {pane.cols}x{pane.rows}
            </span>
          </div>
          <div className="text-neutral-400 text-xs mt-0.5 truncate">
            {pane.currentCommand || "shell"}
          </div>
        </div>
        <svg
          className="w-4 h-4 text-neutral-500 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </div>

      {/* Terminal preview */}
      {preview && (
        <div className="border-t border-neutral-700/50 bg-neutral-900/80 px-3 py-2">
          <pre className="text-[10px] leading-tight text-neutral-400 font-mono whitespace-pre overflow-hidden max-h-[80px]">
            {preview}
          </pre>
        </div>
      )}
    </Link>
  );
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      className={`w-3.5 h-3.5 text-neutral-500 shrink-0 transition-transform ${expanded ? "rotate-90" : ""}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function SessionIcon() {
  return (
    <svg className="w-4 h-4 text-blue-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
      <line x1="8" y1="21" x2="16" y2="21" />
      <line x1="12" y1="17" x2="12" y2="21" />
    </svg>
  );
}

function WindowIcon() {
  return (
    <svg className="w-4 h-4 text-purple-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="9" y1="21" x2="9" y2="9" />
    </svg>
  );
}

function PaneIcon() {
  return (
    <svg className="w-3.5 h-3.5 text-green-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}
