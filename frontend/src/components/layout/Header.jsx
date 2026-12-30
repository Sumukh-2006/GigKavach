import { useEffect, useRef, useState } from 'react';
import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLive } from '../../context/live';
import { useData } from '../../hooks/useData';
import { setDark, useDark } from '../../hooks/useDark';
import { at, rupees } from '../../utils/format';
import { Loaded, Simulated } from '../common/ui';

const STATUS = { live: ['bg-green-500 animate-pulse', 'Live'], polling: ['bg-amber-500', 'Refreshing every 15 s'], recorded: ['bg-blue-500', 'Recorded'] };
const WHERE = { event: '/heatmap', review: '/fraud', appeal: '/fraud?tab=appeals', hold: '/payouts?status=on_hold' };

function useOutside(close) {
  const ref = useRef(null);
  useEffect(() => {
    const click = (e) => { if (!ref.current?.contains(e.target)) close(); };
    document.addEventListener('mousedown', click);
    return () => document.removeEventListener('mousedown', click);
  });
  return ref;
}

function GlobalSearch() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const go = useNavigate();
  useEffect(() => { const t = setTimeout(() => setQuery(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const found = useData(query.length > 1 ? `/search?q=${encodeURIComponent(query)}` : null, { every: 1e8 });
  const ref = useOutside(() => setText(''));
  const open = (to) => { setText(''); go(to); };
  const row = (key, to, title, note) => <button key={key} type="button" onClick={() => open(to)} className="block w-full text-left px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700"><span className="block text-sm font-medium">{title}</span><span className="block text-xs text-gray-500 dark:text-gray-400">{note}</span></button>;
  return (
    <div className="relative max-w-md w-full" ref={ref}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 opacity-70" aria-hidden />
      <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setText('')} aria-label="Search" placeholder="Search workers, areas, payments…"
        className="w-full pl-10 pr-4 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-gigkavach-go" />
      {text.trim().length > 1 && (
        <div className="absolute mt-2 w-full max-h-80 overflow-y-auto text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl">
          <Loaded from={found} empty="Nothing found" isEmpty={(d) => !d.workers.length && !d.zones.length && !d.payouts.length}>{(d) => <>
            {d.workers.map((w) => row(w.id, `/workers?open=${w.id}`, w.name, `${w.phone} · ${w.area}, ${w.city}`))}
            {d.zones.map((z) => row(z.pincode, `/heatmap?area=${z.pincode}`, z.area, `${z.pincode}, ${z.city}`))}
            {d.payouts.map((p) => row(p.id, `/payouts?q=${p.gateway_ref}`, `${rupees(p.amount)} to ${p.name}`, p.gateway_ref))}
          </>}</Loaded>
        </div>)}
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => localStorage.getItem('gk.seen') || '');
  const list = useData('/notifications', { on: ['claims', 'payouts'] });
  const ref = useOutside(() => setOpen(false));
  const go = useNavigate();
  const newest = list.data?.[0]?.at || '';
  const toggle = () => { setOpen(!open); setSeen(newest); localStorage.setItem('gk.seen', newest); };
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={toggle} aria-label={newest > seen ? 'Notifications, new' : 'Notifications'} className="relative p-2 rounded-lg"><Bell className="w-5 h-5" />{newest > seen && <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full" />}</button>
      {open && <div className="absolute right-0 mt-2 w-80 max-w-[90vw] text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl overflow-hidden">
        <p className="p-4 border-b border-gray-200 dark:border-gray-700 font-semibold">Notifications</p>
        <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700"><Loaded from={list} empty="Nothing new">{(d) => d.map((n, i) => (
          <button key={i} type="button" onClick={() => { setOpen(false); go(WHERE[n.kind]); }} className="block w-full text-left p-3 hover:bg-gray-50 dark:hover:bg-gray-700"><span className="block text-sm">{n.text}</span><span className="flex gap-2 items-center mt-1 text-xs text-gray-500 dark:text-gray-400">{at(n.at)}<Simulated when={n.simulated} /></span></button>))}</Loaded></div>
      </div>}
    </div>
  );
}

export function Header({ onMenu }) {
  const dark = useDark();
  const [over, setOver] = useState(false); // once the page slides under it, the bar needs a background
  useEffect(() => { const look = () => setOver(window.scrollY > 12); look(); window.addEventListener('scroll', look, { passive: true }); return () => window.removeEventListener('scroll', look); }, []);
  const [dot, label] = STATUS[useLive().status];
  return (
    <header className="app-top" data-over={over || undefined}>
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 gap-3">
        <div className="flex items-center gap-3 flex-1">
          <button type="button" onClick={onMenu} aria-label="Open menu" className="lg:hidden p-2 rounded-lg"><Menu className="w-5 h-5" /></button>
          <GlobalSearch />
        </div>
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-center gap-2 text-sm font-medium"><span className={`w-2 h-2 rounded-full ${dot}`} /><span className="hidden sm:inline">{label}</span></div>
          <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'Use light colours' : 'Use dark colours'} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">{dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}</button>
          <Notifications />
        </div>
      </div>
    </header>
  );
}
