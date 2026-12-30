import { Suspense, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { staff } from '../../api/client';
import { recording } from '../../api/recorded';
import { LiveProvider } from '../../context/LiveProvider';
import { useReadOnly, useSession } from '../../hooks/useSession';
import { at } from '../../utils/format';
import { Loaded } from '../common/ui';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Sky } from './Sky';

const Banner = ({ children, kind }) => <div role="status" className={`relative px-6 py-2 text-sm text-white ${kind === 'warn' ? 'bg-amber-700' : 'bg-blue-700'}`}>{children}</div>;

export function Layout() {
  const [menu, setMenu] = useState(false);
  const session = useSession(staff);
  const readOnly = useReadOnly();
  const go = useNavigate();
  const { pathname } = useLocation();
  const recorded = recording.isOn();
  const user = recorded ? { name: 'Visitor', role: 'demo' } : session;
  if (!user) return <Navigate to="/login" replace />;
  const leave = async () => { if (recorded) recording.stop(); else await staff.logout(); go('/login'); };
  return (
    <LiveProvider>
      <div className="app flex min-h-screen">
        <Sidebar user={user} isOpen={menu} onClose={() => setMenu(false)} onLogout={leave} />
        <div className="relative flex-1 min-w-0"><Sky>
          <Header onMenu={() => setMenu(true)} />
          {recorded && <Banner>Recorded run from {at(recording.recordedAt())}. The live server is off, so nothing here can be changed.</Banner>}
          {readOnly && <Banner kind="warn">The main database is unavailable. You are seeing the standby copy, and changes are paused.</Banner>}
          <main className="relative max-w-7xl mx-auto p-4 sm:px-6 pt-2 sm:pt-2 pb-16"><div key={pathname} className="wash space-y-6"><Suspense fallback={<div className="pt-52"><Loaded from={{ loading: true }} /></div>}><Outlet context={user} /></Suspense></div></main>
        </Sky>
        </div>
      </div>
    </LiveProvider>
  );
}
