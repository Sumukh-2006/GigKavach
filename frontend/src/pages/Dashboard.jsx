import { AlertTriangle, Clock, CloudLightning, IndianRupee, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MoneyBars } from '../components/common/charts';
import { Badge, Card, Cell, Facts, Loaded, PageTitle, Simulated, Stat, Table } from '../components/common/ui';
import { useData } from '../hooks/useData';
import { at, day, number, PAYOUT, rupees, rupeesExact, severity } from '../utils/format';

const Ok = ({ ok, children }) => <Badge kind={ok ? 'success' : 'danger'}>{children || (ok ? 'Working' : 'Down')}</Badge>;
const seconds = (s) => (s == null ? '–' : s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

function Health() {
  const health = useData('/health/detail', { every: 15000 });
  return (
    <Card title="System health"><Loaded from={health}>{(h) => {
      const count = (kind) => h.processes.filter((p) => p.kind === kind).length;
      return <Facts rows={[
        ['Main database', <Ok key="m" ok={h.mysql} />], ['Standby database', h.standby ? <Ok key="s" ok={h.standby.up}>{h.standby.up ? `${h.standby.seconds_behind} s behind` : 'Down'}</Ok> : 'Not set up'],
        ['Redis', <Ok key="r" ok={h.redis}>{h.redis ? 'Working' : 'Down, using MySQL'}</Ok>], ['Models', <Ok key="mo" ok={Object.values(h.models).every(Boolean)}>{Object.values(h.models).every(Boolean) ? 'Loaded' : 'Using fixed rules'}</Ok>],
        ['API, workers, schedulers', `${count('api')}, ${count('worker')}, ${count('scheduler')}`], ['Jobs waiting', number(h.queue.waiting)], ['Failed jobs', h.queue.failed ? <Link key="f" className="text-gigkavach-red underline" to="/settings">{h.queue.failed}</Link> : 0],
        ['Areas last checked', at(h.last_check)], h.weather_down ? ['Areas with no weather data', h.weather_down] : null]} />;
    }}</Loaded></Card>
  );
}

export default function Dashboard() {
  const main = useData('/dashboard', { on: ['dci', 'claims', 'payouts', 'demo'] });
  const zones = useData('/zones', { on: ['dci'] });
  const payouts = useData('/payouts?page=1&size=20', { on: ['payouts'] });
  return (
    <>
      <PageTitle title="Dashboard" text="Every number here is read from the database." />
      <Loaded from={main}>{(d) => {
        const month = d.last_28_days;
        const todo = [[d.in_review, 'claims to review', '/fraud'], [d.open_appeals, 'open appeals', '/fraud?tab=appeals'], [d.on_hold, 'payouts on hold', '/payouts?status=on_hold']].filter(([n]) => n);
        return (
          <>
            {month.loss_ratio_high && <div role="alert" className="alert-banner warning p-4 rounded-lg flex gap-3 text-sm"><AlertTriangle className="w-5 h-5 shrink-0" aria-hidden />Payouts were {month.loss_ratio}% of premiums over 28 days, above the {month.loss_ratio_alert}% limit.</div>}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <Stat label="Workers covered now" value={number(d.active_workers)} icon={Users} accent="green" />
              <Stat label="Disruptions now" value={d.open_events} icon={CloudLightning} accent={d.open_events ? 'red' : 'green'} />
              <Stat label="Paid out today" value={rupees(d.today.payouts)} note={`${d.today.count} payouts`} icon={IndianRupee} />
              <Stat label="Payouts ÷ premiums" value={`${month.loss_ratio}%`} note={`${rupees(month.payouts)} of ${rupees(month.premiums)}, 28 days`} icon={TrendingUp} accent={month.loss_ratio_high ? 'amber' : 'green'} />
              <Stat label="Average time to pay" value={seconds(month.average_seconds)} note="From approval, 28 days" icon={Clock} />
            </div>
            {todo.length > 0 && <Card title="Needs attention"><div className="flex flex-wrap gap-3">{todo.map(([n, text, to]) => <Link key={to} to={to} className="px-4 py-2 rounded-lg bg-gigkavach-amber/10 text-sm hover:bg-gigkavach-amber/20"><b>{n}</b> {text}</Link>)}</div></Card>}
            <Card title="Premiums and payouts, last 28 days"><MoneyBars data={d.trend} x="day" label={day} money={rupees} /></Card>
          </>);
      }}</Loaded>
      <div className="grid lg:grid-cols-3 gap-6">
        <Card title="Latest payouts" className="lg:col-span-2" extra={<Link to="/payouts" className="text-sm text-gigkavach-orange hover:underline">See all</Link>}>
          <Loaded from={payouts} empty="No payouts yet" isEmpty={(d) => !d.items.length}>{(d) => <Table head={['Worker', 'Area', 'Amount', 'Status', 'Time']}>{d.items.slice(0, 7).map((p) => (
            <tr key={p.id}><Cell>{p.worker}</Cell><Cell>{p.area}</Cell><Cell>{rupeesExact(p.amount)}</Cell><Cell><div className="flex gap-1"><Badge kind={PAYOUT[p.status][1]}>{PAYOUT[p.status][0]}</Badge><Simulated when={p.is_simulated} /></div></Cell><Cell className="whitespace-nowrap">{at(p.paid_at || p.created_at)}</Cell></tr>))}</Table>}</Loaded>
        </Card>
        <div className="space-y-6">
          <Card title="Highest scores now"><Loaded from={zones} empty="No areas set up">{(list) => <ul className="space-y-2 text-sm">{list.slice(0, 5).map((z) => <li key={z.pincode}><Link to={`/heatmap?area=${z.pincode}`} className="flex justify-between gap-2 hover:underline"><span>{z.area}, {z.city}</span><Badge kind={severity(z.score)[2]}>{z.score ?? '–'} {severity(z.score)[0]}</Badge></Link></li>)}</ul>}</Loaded></Card>
          <Health />
        </div>
      </div>
    </>
  );
}
