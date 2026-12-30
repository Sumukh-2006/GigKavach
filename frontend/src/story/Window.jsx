import { useEffect, useRef } from 'react';
import { createScene } from './scene';
import { look } from './timeline';

/** The rainy window from the story, as a quiet background for the login page. */
export default function Window() {
  const canvas = useRef(null);
  useEffect(() => {
    let scene = null;
    try { scene = createScene(canvas.current, { still: window.matchMedia('(prefers-reduced-motion: reduce)').matches }); } catch { /* the plain background stays */ }
    scene?.set(look(1.4));
    const point = (e) => scene?.point(e.clientX, e.clientY);
    window.addEventListener('pointermove', point, { passive: true });
    return () => { window.removeEventListener('pointermove', point); scene?.destroy(); };
  }, []);
  return <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 w-full h-full" />;
}
