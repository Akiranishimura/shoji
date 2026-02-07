import { useState, useEffect, useRef } from "react";
import type { ClientMessage, ServerMessage } from "@shared/protocol";

interface PaneStreamState {
  content: string;
  cols: number;
  rows: number;
}

export function usePaneStream(
  paneId: string | undefined,
  send: (msg: ClientMessage) => void,
  lastMessage: ServerMessage | null,
): PaneStreamState {
  const [state, setState] = useState<PaneStreamState>({
    content: "",
    cols: 80,
    rows: 24,
  });
  const subscribedRef = useRef<string | null>(null);

  // Subscribe/unsubscribe when paneId changes
  useEffect(() => {
    if (!paneId) return;

    send({ type: "subscribe", paneId });
    subscribedRef.current = paneId;

    return () => {
      if (subscribedRef.current) {
        send({ type: "unsubscribe", paneId: subscribedRef.current });
        subscribedRef.current = null;
      }
    };
  }, [paneId, send]);

  // Process incoming paneContent messages for this pane
  useEffect(() => {
    if (!lastMessage || !paneId) return;
    if (lastMessage.type === "paneContent" && lastMessage.paneId === paneId) {
      setState({
        content: lastMessage.content,
        cols: lastMessage.cols,
        rows: lastMessage.rows,
      });
    }
  }, [lastMessage, paneId]);

  return state;
}
