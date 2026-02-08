import { useCallback, useRef } from "react";
import { useParams } from "react-router-dom";
import Layout from "../components/Layout";
import TerminalView from "../components/TerminalView";
import type { TerminalViewHandle } from "../components/TerminalView";
import SpecialKeys from "../components/SpecialKeys";
import { useAuth } from "../hooks/useAuth";
import { useWebSocket } from "../hooks/useWebSocket";
import { usePaneStream } from "../hooks/usePaneStream";
import type { SpecialKey } from "@shared/protocol";

export default function PanePage() {
  const { paneId: rawPaneId } = useParams<{ paneId: string }>();
  // react-router already decodes URL params, so rawPaneId is already "%1" etc.
  // Don't double-decode since "%1" is not valid percent-encoding
  const paneId = rawPaneId || undefined;
  const { token } = useAuth();
  const { send, lastMessage, isConnected } = useWebSocket(token);
  const { content, cursorX, cursorY } = usePaneStream(paneId, send, lastMessage, isConnected);
  const terminalRef = useRef<TerminalViewHandle>(null);

  const handleInput = useCallback(
    (data: string) => {
      if (paneId) {
        send({ type: "input", paneId, data });
      }
    },
    [paneId, send],
  );

  const handleSpecialKey = useCallback(
    (key: SpecialKey) => {
      if (paneId) {
        send({ type: "specialKey", paneId, key });
      }
    },
    [paneId, send],
  );

  const handleControlKey = useCallback(
    (char: string) => {
      if (paneId) {
        send({ type: "controlKey", paneId, char });
      }
    },
    [paneId, send],
  );

  const handleScroll = useCallback(
    (direction: "up" | "down", lines: number) => {
      if (paneId) {
        send({ type: "scroll", paneId, direction, lines });
      }
    },
    [paneId, send],
  );

  const handleResize = useCallback(
    (newCols: number, newRows: number) => {
      if (paneId) {
        send({ type: "resize", paneId, cols: newCols, rows: newRows });
      }
    },
    [paneId, send],
  );

  const handleResizeButton = useCallback(() => {
    terminalRef.current?.fit();
  }, []);

  if (!paneId) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full text-red-400">
          <p>Invalid pane ID</p>
        </div>
      </Layout>
    );
  }

  if (!isConnected) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-full text-neutral-400">
          <div className="text-center">
            <div className="inline-block w-6 h-6 border-2 border-neutral-500 border-t-white rounded-full animate-spin mb-3" />
            <p>Connecting...</p>
          </div>
        </div>
      </Layout>
    );
  }

  const resizeButton = (
    <button
      className="flex items-center gap-1.5 px-2.5 h-9 rounded bg-neutral-700 text-neutral-200 text-xs font-medium active:bg-neutral-500 transition-colors"
      onClick={handleResizeButton}
      aria-label="Resize"
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="15 3 21 3 21 9" />
        <polyline points="9 21 3 21 3 15" />
        <line x1="21" y1="3" x2="14" y2="10" />
        <line x1="3" y1="21" x2="10" y2="14" />
      </svg>
      Fit
    </button>
  );

  return (
    <Layout headerActions={resizeButton}>
      <TerminalView
        ref={terminalRef}
        content={content}
        cursorX={cursorX}
        cursorY={cursorY}
        onInput={handleInput}
        onResize={handleResize}
        onScroll={handleScroll}
      />
      <SpecialKeys
        onSpecialKey={handleSpecialKey}
        onControlKey={handleControlKey}
        onInput={handleInput}
      />
    </Layout>
  );
}
