import { LogOut, PanelLeft, X } from 'lucide-react';
import * as m from 'motion/react-m';
import { Link, NavLink } from 'react-router-dom';
import { titled } from '../../utils/format';
import { Mark } from '../common/Mark';
import { PAGES } from './pages';

/** Folded, it keeps only the icons; the names stay for screen readers and as tooltips. */
export function Sidebar({ user, isOpen, folded, onFold, onClose, onLogout }) {
  const name = folded ? 'lg:sr-only' : '';
  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/60 z-[900] lg:hidden" onClick={onClose} />}
      <aside className={`side fixed lg:sticky top-0 left-0 h-screen shrink-0 flex flex-col z-[901] lg:z-40 w-64 ${folded ? 'lg:w-[4.75rem]' : ''} ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="px-[1.1rem] pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5"><Mark className="h-9 shrink-0" /><div className={name}><p className="text-lg leading-tight font-bold !text-white">GigKavach</p><p className="text-xs !text-gray-300">Operations</p></div></div>
          <button type="button" aria-label="Close menu" onClick={onClose} className="lg:hidden p-1 rounded hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>
        <nav className="flex-1 px-3 py-3 overflow-y-auto overflow-x-hidden"><ul className="space-y-1">{PAGES.map(([to, label, Icon]) => (
          <li key={to}><NavLink to={to} onClick={onClose} title={folded ? label : undefined} className="side-link">{({ isActive }) => <>
            {isActive && <m.span layoutId="side-now" className="side-now" transition={{ type: 'spring', stiffness: 520, damping: 42 }} />}
            <Icon className="relative w-5 h-5 shrink-0" aria-hidden /><span className={`relative ${name}`}>{label}</span></>}</NavLink></li>))}
        </ul></nav>
        <div className="p-3 space-y-1">
          <button type="button" onClick={onFold} aria-label={folded ? 'Unfold the menu' : 'Fold the menu'} className="side-link w-full !hidden lg:!flex"><PanelLeft className="w-5 h-5 shrink-0" aria-hidden /><span className={name}>Fold the menu</span></button>
          <Link to="/" className={`side-link ${folded ? 'lg:!hidden' : ''}`}>How GigKavach works</Link>
          <div className={`flex items-center gap-3 p-2 rounded-xl ${folded ? 'lg:flex-col lg:gap-1 lg:px-0' : 'bg-white/[.06]'}`}>
            <div className="w-9 h-9 shrink-0 rounded-full bg-[#ff9b5c] flex items-center justify-center text-[#2b1002] font-bold text-sm">{user.name[0]}</div>
            <div className={`flex-1 min-w-0 ${name}`}><p className="text-sm font-medium truncate !text-white">{user.name}</p><p className="text-xs !text-gray-300">{user.role === 'demo' ? 'Demo visitor' : titled(user.role)}</p></div>
            <button type="button" onClick={onLogout} aria-label="Log out" className="p-2 rounded-lg text-gray-200 hover:bg-white/10"><LogOut className="w-5 h-5" /></button>
          </div>
        </div>
      </aside>
    </>
  );
}
