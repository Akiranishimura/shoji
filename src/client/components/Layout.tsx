import type { ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useViewportHeight } from "../hooks/useViewportHeight";

interface LayoutProps {
  children: ReactNode;
  headerActions?: ReactNode;
}

export default function Layout({ children, headerActions }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isTerminal = location.pathname.startsWith("/pane/");
  const token = new URLSearchParams(location.search).get("token");
  const viewportHeight = useViewportHeight();

  return (
    <div
      className={`flex flex-col bg-neutral-900 text-white ${viewportHeight ? "" : "h-[100dvh]"}`}
      style={viewportHeight ? { height: `${viewportHeight}px` } : undefined}
    >
      {/* Header */}
      <header className="shrink-0 flex items-center h-12 px-3 bg-neutral-800 border-b border-neutral-700">
        {isTerminal && (
          <button
            className="flex items-center justify-center w-11 h-11 rounded text-neutral-300 hover:text-white active:bg-neutral-700 transition-colors mr-2"
            onClick={() => navigate(token ? `/?token=${encodeURIComponent(token)}` : "/")}
            aria-label="Back"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}
        <h1 className="text-base font-semibold tracking-wide">Shoji</h1>
        {headerActions && <div className="ml-auto flex items-center gap-1">{headerActions}</div>}
      </header>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {children}
      </main>
    </div>
  );
}
