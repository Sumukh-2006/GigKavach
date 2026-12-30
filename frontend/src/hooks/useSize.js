import { useCallback, useState } from 'react';

/** The size of an element, kept up to date: [ref, width, height]. */
export function useSize(width = 800, height = 320) {
  const [size, setSize] = useState([width, height]);
  const ref = useCallback((el) => { const watch = new ResizeObserver(([e]) => setSize([Math.max(1, e.contentRect.width), Math.max(1, e.contentRect.height)])); watch.observe(el); return () => watch.disconnect(); }, []);
  return [ref, ...size];
}
