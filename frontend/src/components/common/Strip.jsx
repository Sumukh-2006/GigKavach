import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

/** A row that is read sideways, like a day in the story. It opens at the newest end. Drag, swipe, scroll or use the two buttons. */
export function Strip({ label, children }) {
  const row = useRef(null); const [ends, setEnds] = useState({ start: true, end: false });
  useEffect(() => {
    const el = row.current;
    const look = () => { const far = el.scrollWidth - el.clientWidth; el.style.setProperty('--at', far > 0 ? el.scrollLeft / far : 1); setEnds((e) => { const next = { start: el.scrollLeft < 4, end: el.scrollLeft > far - 4 }; return e.start === next.start && e.end === next.end ? e : next; }); };
    const watch = new ResizeObserver(look); watch.observe(el); el.scrollLeft = el.scrollWidth; look();
    el.addEventListener('scroll', look, { passive: true }); return () => { watch.disconnect(); el.removeEventListener('scroll', look); };
  }, []);
  const go = (by) => row.current.scrollBy({ left: by * row.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <div className="strip">
      <div className="strip-turn"><button type="button" aria-label="Earlier in the row" disabled={ends.start} onClick={() => go(-1)}><ArrowLeft aria-hidden /></button><button type="button" aria-label="Further along the row" disabled={ends.end} onClick={() => go(1)}><ArrowRight aria-hidden /></button></div>
      <ol ref={row} className="strip-row" tabIndex={0} aria-label={label}>{children}</ol>
    </div>
  );
}
