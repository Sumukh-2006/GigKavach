import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MoneyBars } from '../components/common/charts';
import { Badge, Card, Cell, Facts, Loaded, PageTitle, Simulated, Stat, Stats, Table } from '../components/common/ui';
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
      <PageTitle title="Dashboard" text="Rain, claims and payouts as they happen. Every number is read from the database." figure={main.data && { shape: 'text', value: number(main.data.active_workers), label: 'Workers covered now' }} />
      <Loaded from={main}>{(d) => {
        const month = d.last_28_days;
        const todo = [[d.in_review, 'claims to review', '/fraud'], [d.open_appeals, 'open appeals', '/fraud?tab=appeals'], [d.on_hold, 'payouts on hold', '/payouts?status=on_hold']].filter(([n]) => n);
        return (
          <>
            <Stats>
              <Stat label="Disruptions now" value={d.open_events} kind={d.open_events ? 'bad' : 'good'} />
              <Stat label="Paid out today" value={rupees(d.today.payouts)} note={`${d.today.count} payouts`} />
              <Stat label="Payouts ÷ premiums" value={`${month.loss_ratio}%`} note={`${rupees(month.payouts)} of ${rupees(month.premiums)}, 28 days`} kind={month.loss_ratio_high ? 'warn' : 'good'} />
              <Stat label="Average time to pay" value={seconds(month.average_seconds)} note="From approval, 28 days" />
            </Stats>
            {(month.loss_ratio_high || todo.length > 0) && <Card title="Needs attention"><div className="flex flex-wrap items-center gap-3 text-sm">
              {month.loss_ratio_high && <p role="alert" className="notice"><AlertTriangle className="w-5 h-5 shrink-0" aria-hidden />Payouts were {month.loss_ratio}% of premiums over 28 days, above the {month.loss_ratio_alert}% limit.</p>}
              {todo.map(([n, text, to]) => <Link key={to} to={to} className="notice hover:underline"><b>{n}</b> {text}</Link>)}
            </div></Card>}
            <Card title="Premiums and payouts, last 28 days"><MoneyBars data={d.trend} x="day" label={day} money={rupees} /></Card>
          </>);
      }}</Loaded>
      <div className="grid lg:grid-cols-3 gap-6">
        <Card title="Latest payouts" className="lg:col-span-2" extra={<Link to="/payouts" className="text-sm text-emerald-700 dark:text-emerald-400 hover:underline">See all</Link>}>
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
