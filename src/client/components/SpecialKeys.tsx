import { useState, useCallback } from "react";
import type { SpecialKey } from "@shared/protocol";

interface SpecialKeysProps {
  onSpecialKey: (key: SpecialKey) => void;
  onControlKey: (char: string) => void;
  onInput: (data: string) => void;
}

const MAIN_KEYS: { label: string; key: SpecialKey }[] = [
  { label: "Esc", key: "Escape" },
  { label: "Tab", key: "Tab" },
  { label: "\u2191", key: "Up" },
  { label: "\u2193", key: "Down" },
  { label: "\u2190", key: "Left" },
  { label: "\u2192", key: "Right" },
];

const CTRL_CHARS = ["C", "D", "Z", "A", "E", "L", "U", "K"];

export default function SpecialKeys({ onSpecialKey, onControlKey, onInput }: SpecialKeysProps) {
  const [showCtrl, setShowCtrl] = useState(false);

  const handleTouch = useCallback(
    (e: React.TouchEvent | React.MouseEvent, action: () => void) => {
      e.preventDefault();
      e.stopPropagation();
      action();
    },
    [],
  );

  return (
    <div className="shrink-0 bg-neutral-800/90 backdrop-blur-sm border-t border-neutral-700 safe-area-bottom">
      {/* Ctrl combos row */}
      {showCtrl && (
        <div className="flex gap-1 px-2 pt-2">
          {CTRL_CHARS.map((char) => (
            <button
              key={char}
              className="flex-1 h-11 rounded bg-neutral-700 text-neutral-200 text-sm font-mono flex items-center justify-center active:bg-neutral-500 transition-colors"
              onTouchStart={(e) =>
                handleTouch(e, () => {
                  onControlKey(char);
                  setShowCtrl(false);
                })
              }
              onMouseDown={(e) =>
                handleTouch(e, () => {
                  onControlKey(char);
                  setShowCtrl(false);
                })
              }
            >
              ^{char}
            </button>
          ))}
        </div>
      )}

      {/* Main keys row */}
      <div className="flex gap-1 p-2">
        {/* Ctrl toggle */}
        <button
          className={`flex-1 h-11 rounded text-sm font-mono flex items-center justify-center transition-colors ${
            showCtrl
              ? "bg-blue-600 text-white"
              : "bg-neutral-700 text-neutral-200 active:bg-neutral-500"
          }`}
          onTouchStart={(e) => handleTouch(e, () => setShowCtrl((v) => !v))}
          onMouseDown={(e) => handleTouch(e, () => setShowCtrl((v) => !v))}
        >
          Ctrl
        </button>

        {MAIN_KEYS.map(({ label, key }) => (
          <button
            key={key}
            className="flex-1 h-11 rounded bg-neutral-700 text-neutral-200 text-sm font-mono flex items-center justify-center active:bg-neutral-500 transition-colors"
            onTouchStart={(e) => handleTouch(e, () => onSpecialKey(key))}
            onMouseDown={(e) => handleTouch(e, () => onSpecialKey(key))}
          >
            {label}
          </button>
        ))}

        {/* Newline (Shift+Enter) */}
        <button
          className="flex-1 h-11 rounded bg-neutral-700 text-neutral-200 text-sm font-mono flex items-center justify-center active:bg-neutral-500 transition-colors"
          onTouchStart={(e) => handleTouch(e, () => onInput("\x1b[13;2u"))}
          onMouseDown={(e) => handleTouch(e, () => onInput("\x1b[13;2u"))}
        >
          NL
        </button>

        {/* Enter */}
        <button
          className="flex-1 h-11 rounded bg-neutral-700 text-neutral-200 text-sm font-mono flex items-center justify-center active:bg-neutral-500 transition-colors"
          onTouchStart={(e) => handleTouch(e, () => onSpecialKey("Enter"))}
          onMouseDown={(e) => handleTouch(e, () => onSpecialKey("Enter"))}
        >
          ⏎
        </button>
      </div>
    </div>
  );
}
