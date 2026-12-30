import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';

const TURN = 150; // pixels of scrolling between one step and the next

/** Steps placed one behind another. Scrolling, or the buttons, travels towards the last one. */
export function Trip({ label, steps }) {
  const box = useRef(null); const [now, setNow] = useState(0);
  useEffect(() => {
    const el = box.current; const cards = [...el.querySelectorAll('.trip-step')]; const flat = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const look = () => {
      const at = el.scrollTop / TURN; setNow(Math.min(cards.length - 1, Math.round(at)));
      cards.forEach((c, i) => { const d = flat ? Math.round(at) - i : at - i; c.style.transform = flat ? '' : `translate3d(0, ${-26 * Math.max(0, -d)}px, ${d * 240}px)`; c.style.opacity = d > 0 ? Math.max(0, 1 - d * 2.2) : flat && d < 0 ? 0 : Math.max(0, 1 + d * 0.3); c.style.zIndex = cards.length - i; });
    };
    look(); el.addEventListener('scroll', look, { passive: true }); return () => el.removeEventListener('scroll', look);
  }, [steps.length]);
  const go = (i) => box.current.scrollTo({ top: i * TURN, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <div>
      <div ref={box} className="trip" role="group" aria-label={label} tabIndex={0}>
        <div style={{ height: `calc(100% + ${(steps.length - 1) * TURN}px)` }}><div className="trip-stage">{steps.map((s, i) => (
          <div key={i} className="trip-step" data-kind={s.kind} data-now={i === now || undefined} aria-hidden={i !== now}><strong>{s.title}</strong><span>{s.text}</span></div>))}</div></div>
      </div>
      <div className="flex items-center justify-between mt-3 text-sm"><span aria-live="polite">Step {now + 1} of {steps.length}</span><span className="flex gap-2"><Button variant="outline" small disabled={now === 0} onClick={() => go(now - 1)}>Step back</Button><Button small disabled={now === steps.length - 1} onClick={() => go(now + 1)}>Next step</Button></span></div>
    </div>
  );
}
