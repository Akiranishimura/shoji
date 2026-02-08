import { useState, useEffect, useRef } from "react";
import type { ClientMessage, ServerMessage } from "@shared/protocol";

interface PaneStreamState {
  content: string;
  cols: number;
  rows: number;
  cursorX: number;
  cursorY: number;
}

export function usePaneStream(
  paneId: string | undefined,
  send: (msg: ClientMessage) => void,
  lastMessage: ServerMessage | null,
  isConnected: boolean,
): PaneStreamState {
  const [state, setState] = useState<PaneStreamState>({
    content: "",
    cols: 80,
    rows: 24,
    cursorX: 0,
    cursorY: 0,
  });
  const subscribedRef = useRef<string | null>(null);

  // Subscribe/unsubscribe when paneId changes or connection is established
  useEffect(() => {
    if (!paneId || !isConnected) return;

    send({ type: "subscribe", paneId });
    subscribedRef.current = paneId;

    return () => {
      if (subscribedRef.current) {
        send({ type: "unsubscribe", paneId: subscribedRef.current });
        subscribedRef.current = null;
      }
    };
  }, [paneId, send, isConnected]);

  // Process incoming paneContent messages for this pane
  useEffect(() => {
    if (!lastMessage || !paneId) return;
    if (lastMessage.type === "paneContent" && lastMessage.paneId === paneId) {
      setState({
        content: lastMessage.content,
        cols: lastMessage.cols,
        rows: lastMessage.rows,
        cursorX: lastMessage.cursorX,
        cursorY: lastMessage.cursorY,
      });
    }
  }, [lastMessage, paneId]);

  return state;
}
