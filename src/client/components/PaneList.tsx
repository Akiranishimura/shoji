import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import type { PaneInfo, ServerMessage } from "@shared/protocol";

interface PaneListProps {
  token: string | null;
  lastMessage?: ServerMessage | null;
}

export default function PaneList({ token, lastMessage }: PaneListProps) {
  const [panes, setPanes] = useState<PaneInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch initial pane list from REST API
  useEffect(() => {
    if (!token) return;

    async function fetchPanes() {
      try {
        const res = await fetch(`/api/sessions?token=${encodeURIComponent(token!)}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = await res.json();
        // API returns { sessions: [{ windows: [{ panes }] }] } - flatten to PaneInfo[]
        if (data.sessions) {
          const flat: PaneInfo[] = [];
          for (const session of data.sessions) {
            for (const window of session.windows) {
              flat.push(...window.panes);
            }
          }
          setPanes(flat);
        } else {
          setPanes(data.panes ?? []);
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load panes");
      } finally {
        setLoading(false);
      }
    }

    fetchPanes();
  }, [token]);

  // Update from WebSocket paneList messages
  useEffect(() => {
    if (lastMessage && lastMessage.type === "paneList") {
      setPanes(lastMessage.panes);
      setLoading(false);
    }
  }, [lastMessage]);

  // Group panes by session
  const grouped = panes.reduce<Record<string, PaneInfo[]>>((acc, pane) => {
    if (!acc[pane.sessionName]) {
      acc[pane.sessionName] = [];
    }
    acc[pane.sessionName].push(pane);
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-400">
        <p>Loading panes...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full text-red-400">
        <p>Error: {error}</p>
      </div>
    );
  }

  if (panes.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-neutral-400">
        <p>No tmux panes found. Is tmux running?</p>
      </div>
    );
  }

  return (
    <div className="p-4 overflow-y-auto h-full">
      {Object.entries(grouped).map(([sessionName, sessionPanes]) => (
        <div key={sessionName} className="mb-6">
          <h2 className="text-sm font-semibold text-neutral-400 uppercase tracking-wider mb-3">
            {sessionName}
          </h2>
          <div className="space-y-2">
            {sessionPanes.map((pane) => (
              <Link
                key={pane.id}
                to={`/pane/${encodeURIComponent(pane.id)}?token=${encodeURIComponent(token ?? "")}`}
                className="block p-4 bg-neutral-800 rounded-lg hover:bg-neutral-700 active:bg-neutral-600 transition-colors no-underline"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-white font-medium">
                        {pane.windowName}
                      </span>
                      <span className="text-neutral-500 text-sm">
                        :{pane.windowIndex}.{pane.paneIndex}
                      </span>
                      {pane.active && (
                        <span className="inline-block w-2 h-2 rounded-full bg-green-400" />
                      )}
                    </div>
                    <div className="text-neutral-400 text-sm mt-1 truncate">
                      {pane.currentCommand || "shell"}
                    </div>
                  </div>
                  <div className="text-neutral-500 text-xs ml-3 shrink-0">
                    {pane.cols}x{pane.rows}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
