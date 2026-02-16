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
  history: string;
  cursorX: number;
  cursorY: number;
  onInput: (data: string) => void;
  onResize: (cols: number, rows: number) => void;
}

export default forwardRef(function TerminalView({ content, history, cursorX, cursorY, onInput, onResize }: TerminalViewProps, ref: Ref<TerminalViewHandle>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const prevContentRef = useRef<string>("");
  const historyWrittenRef = useRef<boolean>(false);
  const isScrolledBackRef = useRef<boolean>(false);
  const pendingUpdateRef = useRef<{ content: string; cursorX: number; cursorY: number } | null>(null);
  const onInputRef = useRef(onInput);
  const onResizeRef = useRef(onResize);

  onInputRef.current = onInput;
  onResizeRef.current = onResize;

  // Touch scroll → xterm.js local scrolling
  useTouchScroll(containerRef, useCallback((direction: "up" | "down", lines: number) => {
    const terminal = terminalRef.current;
    if (!terminal) return;
    terminal.scrollLines(direction === "up" ? -lines : lines);
  }, []));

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
      scrollback: 10000,
      scrollSensitivity: 3,
      fastScrollSensitivity: 10,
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
    historyWrittenRef.current = false;

    // Small delay for the DOM to settle before fitting
    requestAnimationFrame(() => {
      fitAndNotify();
    });

    terminal.onData((data) => {
      onInputRef.current(data);
    });

    // Track whether user is scrolled back
    terminal.onScroll(() => {
      const buf = terminal.buffer.active;
      const atBottom = buf.viewportY >= buf.baseY;
      const wasScrolledBack = isScrolledBackRef.current;
      isScrolledBackRef.current = !atBottom;

      // If user just scrolled back to bottom, apply pending update
      if (wasScrolledBack && atBottom && pendingUpdateRef.current) {
        const { content: c, cursorX: cx, cursorY: cy } = pendingUpdateRef.current;
        pendingUpdateRef.current = null;
        overwriteVisibleArea(terminal, c, cx, cy);
      }
    });

    return () => {
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
      prevContentRef.current = "";
      historyWrittenRef.current = false;
      isScrolledBackRef.current = false;
      pendingUpdateRef.current = null;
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

  // Write scrollback history once when received
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal || !history || historyWrittenRef.current) return;

    historyWrittenRef.current = true;
    terminal.reset();
    terminal.write(history);
  }, [history]);

  // Overwrite visible area when content changes (no reset, preserves scrollback)
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal || !content) return;

    if (content !== prevContentRef.current) {
      prevContentRef.current = content;

      // If user is scrolled back, buffer the update
      if (isScrolledBackRef.current) {
        pendingUpdateRef.current = { content, cursorX, cursorY };
        return;
      }

      overwriteVisibleArea(terminal, content, cursorX, cursorY);
    }
  }, [content, cursorX, cursorY]);

  return (
    <div
      ref={containerRef}
      className="xterm-container flex-1 min-h-0"
    />
  );
});

function overwriteVisibleArea(terminal: Terminal, content: string, cursorX: number, cursorY: number): void {
  const lines = content.split('\n');
  // Move cursor to top-left, then write each line clearing to end
  let seq = '\x1b[H';
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) seq += '\n';
    seq += lines[i] + '\x1b[0m\x1b[K';
  }
  // Clear everything below the last written line
  seq += '\x1b[J';
  // Position cursor where tmux reports it
  seq += `\x1b[${cursorY + 1};${cursorX + 1}H`;
  terminal.write(seq);
}
