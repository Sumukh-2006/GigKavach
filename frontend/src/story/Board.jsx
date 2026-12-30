import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

const TILES = [
  ['/dashboard', 'Dashboard', 'Who is covered, what is paid', 'dashboard'], ['/heatmap', 'Heatmap', 'Every area’s score on a map', 'heatmap'], ['/demo', 'Demo console', 'Start a storm and watch it pay', 'demo'],
  ['/simulator', 'Chat simulator', 'Sign up as a rider', 'simulator'], ['/payouts', 'Payouts', 'Each payment and its history', 'payouts'], ['/fraud', 'Claims and fraud', 'What was flagged, and why', 'fraud'],
  ['/analytics', 'Analytics', 'Premiums against payouts', 'analytics'], ['/workers', 'Workers', 'Plans, areas and trust', 'workers'], ['/worker', 'Rider’s page', 'What a rider sees', 'rider'],
];
const COLUMNS = 3; const STEP = { x: 392, y: 322 }; const WORLD = { x: COLUMNS * STEP.x, y: 3 * STEP.y };
const wrap = (v, size) => ((v % size) + size) % size;

/** A board with no edges. Tiles that leave on one side come back on the other. */
export function Board() {
  const view = useRef(null); const tiles = useRef([]); const at = useRef({ x: 40, y: 30, vx: -0.25, vy: -0.12, held: null, moved: 0 });

  useEffect(() => {
    const box = view.current; const s = at.current; const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; let raf = 0; let visible = false;
    const place = () => tiles.current.forEach((el, i) => {
      if (!el) return;
      const copy = Math.floor(i / TILES.length); const n = i % TILES.length; const wide = WORLD.x * 2;
      const x = wrap((n % COLUMNS) * STEP.x + (copy % 2) * WORLD.x + s.x + STEP.x, wide) - STEP.x; const y = wrap(Math.floor(n / COLUMNS) * STEP.y + Math.floor(copy / 2) * WORLD.y + (n % 2) * 26 + s.y + STEP.y, WORLD.y * 2) - STEP.y;
      el.style.transform = `translate3d(${x}px,${y}px,0)`; el.style.visibility = x > box.clientWidth || y > box.clientHeight ? 'hidden' : 'visible';
    });
    const tick = () => {
      raf = 0;
      if (!s.held && !box.matches(':focus-within')) { s.x += s.vx; s.y += s.vy; const slow = Math.hypot(s.vx, s.vy) > 0.3 ? 0.95 : 1; s.vx *= slow; s.vy *= slow; place(); }
      if (visible && !still) raf = requestAnimationFrame(tick);
    };
    const watcher = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !raf && !still) raf = requestAnimationFrame(tick); }); watcher.observe(box);
    const down = (e) => { if (e.button) return; s.held = { x: e.clientX, y: e.clientY }; s.moved = 0; };
    const move = (e) => {
      if (!s.held) return;
      const dx = e.clientX - s.held.x; const dy = e.clientY - s.held.y; s.moved += Math.abs(dx) + Math.abs(dy);
      if (s.moved > 6 && !box.hasPointerCapture(e.pointerId)) { box.setPointerCapture(e.pointerId); box.dataset.held = ''; }
      s.x += dx; s.vx = dx; s.held = { x: e.clientX, y: e.clientY };
      if (e.pointerType !== 'touch') { s.y += dy; s.vy = dy; } // on a phone, up and down still scrolls the page
      place();
    };
    const up = () => { s.held = null; delete box.dataset.held; if (still) { s.vx = 0; s.vy = 0; } };
    const click = (e) => { if (s.moved > 6) { e.preventDefault(); e.stopPropagation(); } };
    const keys = (e) => { const by = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowDown: [0, -60] }[e.key]; if (by && e.target === box) { e.preventDefault(); s.x += by[0]; s.y += by[1]; place(); } };
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); box.addEventListener('click', click, true); box.addEventListener('keydown', keys); window.addEventListener('resize', place);
    place();
    return () => { cancelAnimationFrame(raf); visible = false; watcher.disconnect(); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('resize', place); box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move); box.removeEventListener('click', click, true); box.removeEventListener('keydown', keys); };
  }, []);

  return (
    <>
      <div className="st-look-head"><div><h2>Look around</h2><p>Drag the board or use the arrow keys, then open a page.</p></div>
        <div className="st-look-do"><Link to="/dashboard" className="st-button">Open the app</Link><Link to="/worker" className="st-button st-quiet">I’m a rider</Link></div></div>
      {/* Focus lets the arrow keys move the board. Up goes back to the story; the board repeats, so nothing is out of reach. */}
      <div ref={view} className="st-board" role="group" tabIndex={0} aria-label="Pages. Drag, or use the arrow keys, to move the board. Up goes back">
        {Array.from({ length: 4 }, (_, copy) => TILES.map(([to, name, what, shot], i) => (
          <Link key={`${copy}${to}`} ref={(el) => { tiles.current[copy * TILES.length + i] = el; }} to={to} draggable={false} className="st-tile" aria-hidden={copy ? true : undefined} tabIndex={-1}>
            <img src={`/story/${shot}.webp`} alt="" loading="lazy" draggable={false} /><strong>{name}</strong><span>{what}</span></Link>)))}
      </div>
      <nav className="st-list" aria-label="All pages"><ul>{TILES.map(([to, name]) => <li key={to}><Link to={to}>{name}</Link></li>)}</ul></nav>
    </>
  );
}
