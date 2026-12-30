import { Suspense, useState } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import { staff } from '../../api/client';
import { recording } from '../../api/recorded';
import { LiveProvider } from '../../context/LiveProvider';
import { useReadOnly, useSession } from '../../hooks/useSession';
import { at } from '../../utils/format';
import { Loaded } from '../common/ui';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const Banner = ({ children, kind }) => <div role="status" className={`px-6 py-2 text-sm text-white ${kind === 'warn' ? 'bg-amber-700' : 'bg-blue-700'}`}>{children}</div>;

export function Layout() {
  const [menu, setMenu] = useState(false);
  const session = useSession(staff);
  const readOnly = useReadOnly();
  const go = useNavigate();
  const recorded = recording.isOn();
  const user = recorded ? { name: 'Visitor', role: 'demo' } : session;
  if (!user) return <Navigate to="/login" replace />;
  const leave = async () => { if (recorded) recording.stop(); else await staff.logout(); go('/login'); };
  return (
    <LiveProvider>
      <div className="flex min-h-screen">
        <Sidebar user={user} isOpen={menu} onClose={() => setMenu(false)} onLogout={leave} />
        <div className="flex-1 min-w-0">
          <Header onMenu={() => setMenu(true)} />
          {recorded && <Banner>Recorded run from {at(recording.recordedAt())}. The live server is off, so nothing here can be changed.</Banner>}
          {readOnly && <Banner kind="warn">The main database is unavailable. You are seeing the standby copy, and changes are paused.</Banner>}
          <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6"><Suspense fallback={<Loaded from={{ loading: true }} />}><Outlet context={user} /></Suspense></main>
        </div>
      </div>
    </LiveProvider>
  );
}
