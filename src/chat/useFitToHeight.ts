import { useLayoutEffect, useRef } from 'react';

/**
 * Shrinks a block so it always fits the height available to it, instead of
 * scrolling or being cut off.
 *
 * Attach `outer` to the element that defines the available space and `inner`
 * to the content. The content is scaled down (never up) from its top corner,
 * and `frame` takes the scaled height so the layout around it stays correct.
 */
export function useFitToHeight<
  Outer extends HTMLElement,
  Frame extends HTMLElement,
  Inner extends HTMLElement,
>(minScale = 0.5) {
  const outer = useRef<Outer>(null);
  const frame = useRef<Frame>(null);
  const inner = useRef<Inner>(null);

  useLayoutEffect(() => {
    const outerNode = outer.current;
    const frameNode = frame.current;
    const innerNode = inner.current;
    if (!outerNode || !frameNode || !innerNode) return;

    const fit = () => {
      const style = getComputedStyle(outerNode);
      const available =
        outerNode.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      // offsetHeight is the natural height: transforms do not change it.
      const natural = innerNode.offsetHeight;
      if (available <= 0 || natural <= 0) return;
      const scale = Math.max(minScale, Math.min(1, available / natural));
      innerNode.style.transform = scale < 1 ? `scale(${scale})` : '';
      frameNode.style.height = `${natural * scale}px`;
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(outerNode);
    observer.observe(innerNode);
    // Web fonts change text height once they finish loading.
    void document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [minScale]);

  return { outer, frame, inner };
}
