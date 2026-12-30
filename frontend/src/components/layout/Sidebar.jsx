import { BarChart3, CloudLightning, LayoutDashboard, LogOut, Map, MessageCircle, Settings, ShieldAlert, Users, Wallet, X } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { titled } from '../../utils/format';

const LINKS = [['/dashboard', 'Dashboard', LayoutDashboard], ['/heatmap', 'Heatmap', Map], ['/workers', 'Workers', Users], ['/payouts', 'Payouts', Wallet], ['/analytics', 'Analytics', BarChart3], ['/fraud', 'Claims & fraud', ShieldAlert], ['/demo', 'Demo console', CloudLightning], ['/simulator', 'Chat simulator', MessageCircle], ['/settings', 'Settings', Settings]];

export function Sidebar({ user, isOpen, onClose, onLogout }) {
  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/50 z-[900] lg:hidden" onClick={onClose} />}
      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-64 flex flex-col z-[901] lg:z-40 transition-transform duration-300 bg-white dark:bg-gigkavach-navy border-r border-gray-200 dark:border-gray-800 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-6 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg bg-gigkavach-orange flex items-center justify-center text-white font-bold text-sm">GK</div>
            <div><p className="text-sm font-bold !text-gray-900 dark:!text-white">GigKavach</p><p className="text-xs">Operations</p></div>
          </div>
          <button type="button" aria-label="Close menu" onClick={onClose} className="lg:hidden p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800"><X className="w-5 h-5" /></button>
        </div>
        <nav className="flex-1 px-3 py-4 overflow-y-auto"><ul className="space-y-1.5">{LINKS.map(([to, label, Icon]) => (
          <li key={to}><NavLink to={to} onClick={onClose} className={({ isActive }) => `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-gigkavach-orange text-white shadow-md' : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'}`}><Icon className="w-5 h-5 shrink-0" aria-hidden />{label}</NavLink></li>))}
        </ul></nav>
        <div className="p-4 border-t border-gray-200 dark:border-gray-800"><Link to="/" className="block px-3 pb-3 text-sm text-gray-600 dark:text-gray-300 hover:underline">How GigKavach works</Link><div className="flex items-center gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-800">
          <div className="w-10 h-10 rounded-full bg-gigkavach-orange flex items-center justify-center text-white font-bold text-sm">{user.name[0]}</div>
          <div className="flex-1 min-w-0"><p className="text-sm font-medium truncate !text-gray-900 dark:!text-white">{user.name}</p><p className="text-xs">{user.role === 'demo' ? 'Demo visitor' : titled(user.role)}</p></div>
          <button type="button" onClick={onLogout} aria-label="Log out" className="p-2 rounded-lg text-gray-500 hover:bg-red-100 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-900/30"><LogOut className="w-5 h-5" /></button>
        </div></div>
      </aside>
    </>
  );
}
