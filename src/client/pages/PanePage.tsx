import { useCallback } from "react";
import { useParams } from "react-router-dom";
import Layout from "../components/Layout";
import TerminalView from "../components/TerminalView";
import SpecialKeys from "../components/SpecialKeys";
import { useAuth } from "../hooks/useAuth";
import { useWebSocket } from "../hooks/useWebSocket";
import { usePaneStream } from "../hooks/usePaneStream";
import type { SpecialKey } from "@shared/protocol";

export default function PanePage() {
  const { paneId: rawPaneId } = useParams<{ paneId: string }>();
  const paneId = rawPaneId ? decodeURIComponent(rawPaneId) : undefined;
  const { token } = useAuth();
  const { send, lastMessage, isConnected } = useWebSocket(token);
  const { content, cols, rows } = usePaneStream(paneId, send, lastMessage);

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

  return (
    <Layout>
      <TerminalView
        content={content}
        cols={cols}
        rows={rows}
        onInput={handleInput}
      />
      <SpecialKeys
        onSpecialKey={handleSpecialKey}
        onControlKey={handleControlKey}
      />
    </Layout>
  );
}
