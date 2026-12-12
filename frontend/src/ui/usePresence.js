import { useEffect, useRef, useState } from 'react';

/**
 * Keeps the last non-null `value` on screen while its exit animation plays.
 *
 * Returns { shown, closing, ref }: render `shown`, put `data-closing` on the element
 * while `closing`, and attach `ref` to it. When `value` becomes null the hook waits for
 * the element's own transitions and animations to finish (2 s at most), then drops it.
 * If nothing is animating (for example with reduced motion) it drops it straight away.
 */
export function usePresence(value) {
  const [shown, setShown] = useState(value);
  const ref = useRef(null);

  // Derived state: adopt a new value during render, the pattern React recommends.
  if (value != null && value !== shown) setShown(value);
  const closing = value == null && shown != null;

  useEffect(() => {
    if (!closing) return undefined;
    let cancelled = false;
    // React 18 runs effects from clicks before the browser restyles, so the exit
    // transition doesn't exist yet. Look for it on the next frame.
    const frame = requestAnimationFrame(() => {
      // Only time-based animations: a scroll-driven one (like a scroll fade) never finishes.
      const animations = (ref.current?.getAnimations() ?? []).filter(
        (a) => a.timeline === document.timeline,
      );
      Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]).then(() => {
        if (!cancelled) setShown(null);
      });
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
    };
  }, [closing]);

  return { shown, closing, ref };
}
