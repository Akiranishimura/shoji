import { useState, useEffect, useRef } from "react";

export function useKeyboardHeight(): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const initialHeightRef = useRef(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    initialHeightRef.current = viewport.height;

    const onViewportChange = () => {
      // Compare current viewport height to initial (no-keyboard) height.
      // A significant decrease means the keyboard is open.
      const diff = initialHeightRef.current - viewport.height;

      if (diff > 100) {
        setKeyboardHeight(Math.round(diff));
      } else {
        setKeyboardHeight(0);
        // Update initial height for orientation changes / browser chrome
        initialHeightRef.current = viewport.height;
      }
    };

    viewport.addEventListener("resize", onViewportChange);
    viewport.addEventListener("scroll", onViewportChange);

    return () => {
      viewport.removeEventListener("resize", onViewportChange);
      viewport.removeEventListener("scroll", onViewportChange);
    };
  }, []);

  return keyboardHeight;
}
