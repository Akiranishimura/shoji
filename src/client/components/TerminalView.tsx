import { useEffect, useRef, useCallback, useImperativeHandle, forwardRef } from "react";
import type { Ref } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import { useTouchScroll } from "../hooks/useTouchScroll";

export interface TerminalViewHandle {
  fit: () => void;
}

interface TerminalViewProps {
  content: string;
  cursorX: number;
  cursorY: number;
  onInput: (data: string) => void;
  onResize: (cols: number, rows: number) => void;
  onScroll?: (direction: "up" | "down", lines: number) => void;
}

export default forwardRef(function TerminalView({ content, cursorX, cursorY, onInput, onResize, onScroll }: TerminalViewProps, ref: Ref<TerminalViewHandle>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const prevContentRef = useRef<string>("");
  const onInputRef = useRef(onInput);
  const onResizeRef = useRef(onResize);

  onInputRef.current = onInput;
  onResizeRef.current = onResize;

  useTouchScroll(containerRef, onScroll);

  useImperativeHandle(ref, () => ({
    fit: () => fitAndNotify(),
  }));

  const fitAndNotify = useCallback(() => {
    const fitAddon = fitAddonRef.current;
    const terminal = terminalRef.current;
    if (!fitAddon || !terminal) return;

    try {
      fitAddon.fit();
      onResizeRef.current(terminal.cols, terminal.rows);
    } catch {
      // Ignore fit errors
    }
  }, []);

  // Initialize terminal
  useEffect(() => {
    if (!containerRef.current) return;

    const terminal = new Terminal({
      fontSize: 14,
      fontFamily: "'Menlo', 'Monaco', 'Courier New', monospace",
      theme: {
        background: "#1a1a2e",
        foreground: "#e0e0e0",
        cursor: "#e0e0e0",
        cursorAccent: "#1a1a2e",
        selectionBackground: "rgba(255, 255, 255, 0.2)",
        black: "#1a1a2e",
        red: "#ff6b6b",
        green: "#51cf66",
        yellow: "#ffd43b",
        blue: "#74c0fc",
        magenta: "#da77f2",
        cyan: "#66d9ef",
        white: "#e0e0e0",
        brightBlack: "#555568",
        brightRed: "#ff8787",
        brightGreen: "#69db7c",
        brightYellow: "#ffe066",
        brightBlue: "#91d5ff",
        brightMagenta: "#e599f7",
        brightCyan: "#99e9f2",
        brightWhite: "#ffffff",
      },
      cursorBlink: true,
      scrollback: 1000,
      convertEol: true,
      allowProposedApi: true,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    terminal.loadAddon(fitAddon);
    terminal.loadAddon(webLinksAddon);
    terminal.open(containerRef.current);

    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;

    // Small delay for the DOM to settle before fitting
    requestAnimationFrame(() => {
      fitAndNotify();
    });

    terminal.onData((data) => {
      onInputRef.current(data);
    });

    return () => {
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
      prevContentRef.current = "";
    };
  }, [fitAndNotify]);

  // Handle container resize via ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver(() => {
      fitAndNotify();
    });

    observer.observe(container);

    return () => observer.disconnect();
  }, [fitAndNotify]);

  // Write content when it changes, then restore cursor position
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal || !content) return;

    // Only update if content actually changed
    if (content !== prevContentRef.current) {
      prevContentRef.current = content;
      terminal.reset();
      terminal.write(content);
      // Move cursor to the position reported by tmux (ANSI: 1-indexed)
      terminal.write(`\x1b[${cursorY + 1};${cursorX + 1}H`);
    }
  }, [content, cursorX, cursorY]);

  return (
    <div
      ref={containerRef}
      className="xterm-container flex-1 min-h-0"
    />
  );
});
