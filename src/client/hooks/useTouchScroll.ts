import { useEffect, useRef } from "react";

const LINE_HEIGHT = 10; // 感度を上げるため小さめに
const FRICTION = 0.95; // 減速を緩やかにしてモメンタムを伸ばす
const MIN_VELOCITY = 0.3; // より長くモメンタム継続

export function useTouchScroll(
  containerRef: React.RefObject<HTMLElement | null>,
  onScroll?: (direction: "up" | "down", lines: number) => void,
): void {
  const onScrollRef = useRef(onScroll);
  onScrollRef.current = onScroll;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let lastY = 0;
    let lastTime = 0;
    let active = false;
    let accum = 0;
    let velocity = 0;
    let rafId = 0;

    function emitLines() {
      const lines = Math.trunc(accum / LINE_HEIGHT);
      if (lines !== 0) {
        accum -= lines * LINE_HEIGHT;
        const direction = lines > 0 ? "up" : "down";
        onScrollRef.current?.(direction, Math.abs(lines));
      }
    }

    function onTouchStart(e: TouchEvent) {
      if (e.touches.length !== 1) return;
      cancelAnimationFrame(rafId);
      lastY = e.touches[0].clientY;
      lastTime = e.timeStamp;
      active = true;
      accum = 0;
      velocity = 0;
    }

    function onTouchMove(e: TouchEvent) {
      if (!active || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const now = e.timeStamp;
      const dy = y - lastY; // 自然スクロール: 指下=正=scroll up
      const dt = now - lastTime;

      if (dt > 0) {
        // 指数移動平均で速度を平滑化（px/frame @60fps に正規化）
        velocity = 0.8 * ((dy / dt) * 16) + 0.2 * velocity;
      }

      accum += dy;
      lastY = y;
      lastTime = now;

      emitLines();
    }

    function onTouchEnd() {
      if (!active) return;
      active = false;

      // 速度が十分ならモメンタムスクロール開始
      if (Math.abs(velocity) >= MIN_VELOCITY) {
        const tick = () => {
          velocity *= FRICTION;
          if (Math.abs(velocity) < MIN_VELOCITY) {
            accum = 0;
            return;
          }
          accum += velocity;
          emitLines();
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } else {
        accum = 0;
      }
    }

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
    };
  }, [containerRef]);
}
