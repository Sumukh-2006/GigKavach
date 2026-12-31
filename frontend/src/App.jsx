import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Guard } from './components/common/Guard';
import { Loaded, ToastProvider } from './components/common/ui';
import { Cursor } from './components/cursor/Cursor';
import { Layout } from './components/layout/Layout';
import Login from './pages/Login';

const page = (load) => lazy(load);
const Story = page(() => import('./story/Story'));
const Dashboard = page(() => import('./pages/Dashboard'));
const Heatmap = page(() => import('./pages/Heatmap'));
const Workers = page(() => import('./pages/Workers'));
const Payouts = page(() => import('./pages/Payouts'));
const Analytics = page(() => import('./pages/Analytics'));
const Fraud = page(() => import('./pages/Fraud'));
const Demo = page(() => import('./pages/Demo'));
const Simulator = page(() => import('./pages/Simulator'));
const Settings = page(() => import('./pages/Settings'));
const WorkerApp = page(() => import('./pages/worker/WorkerApp'));
const SharedLink = page(() => import('./pages/worker/SharedLink'));

export default function App() {
  return (
    <ToastProvider><Cursor /><Guard>
      <Suspense fallback={<div className="p-6"><Loaded from={{ loading: true }} /></div>}>
        <Routes>
          <Route path="/" element={<Story />} />
          <Route path="/login" element={<Login />} />
          <Route path="/worker/*" element={<WorkerApp />} />
          <Route path="/link/:token/:page" element={<SharedLink />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/heatmap" element={<Heatmap />} />
            <Route path="/workers" element={<Workers />} />
            <Route path="/payouts" element={<Payouts />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/fraud" element={<Fraud />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/simulator" element={<Simulator />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Guard></ToastProvider>
  );
}
