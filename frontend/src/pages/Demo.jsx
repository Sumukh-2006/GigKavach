import { useState } from 'react';
import { CheckCircle2, Circle, Loader2 } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { staff } from '../api/client';
import { Badge, Button, Card, Facts, Field, Loaded, PageTitle, Select } from '../components/common/ui';
import { useToast } from '../context/live';
import { useAction, useData } from '../hooks/useData';
import { at, rupeesExact } from '../utils/format';

const KINDS = [['storm', 'Rainstorm'], ['heatwave', 'Heatwave'], ['smog', 'Heavy smog'], ['curfew', 'Curfew']];

function Progress({ id }) {
  const [over, setOver] = useState(false);
  const run = useData(`/demo/storm/${id}`, { every: over ? 1e8 : 700 });
  if (run.data?.finished && !over) setOver(true);
  return (
    <Card title="Progress" extra={<Badge kind={over ? 'success' : 'info'}>{over ? 'Finished' : 'Running'}</Badge>}><Loaded from={run}>{(r) => {
      const now = r.steps.findIndex((s) => !s.done);
      return (
        <div className="grid md:grid-cols-2 gap-6">
          <ol className="space-y-3">{r.steps.map((s, i) => <li key={s.name} className="flex items-center gap-3 text-sm">{s.done ? <CheckCircle2 aria-label="done" className="w-5 h-5 text-green-600 dark:text-green-400" /> : i === now ? <Loader2 aria-label="waiting" className="w-5 h-5 animate-spin text-gigkavach-orange" /> : <Circle aria-label="waiting" className="w-5 h-5 text-gray-400" />}<span className={s.done ? 'font-medium' : ''}>{s.name}</span></li>)}</ol>
          <div><Facts rows={[['Simulated time', `${at(r.starts_at)} to ${at(r.ends_at)}`], ['Claims', r.claims], ['Checked for fraud', r.assessed], ['Sent to review', r.review], ['Blocked', r.blocked], ['Payouts paid', `${r.paid_count} of ${r.payouts}`], ['Amount paid', rupeesExact(r.paid_amount)], ['Workers messaged', r.messages]]} />
            <p className="text-sm mt-3 flex flex-wrap gap-3">{[['/payouts', 'See the payouts'], ['/fraud', 'See the claims'], [`/heatmap?area=${r.pincode}`, 'See the area']].map(([to, text]) => <Link key={to} to={to} className="text-gigkavach-orange hover:underline">{text}</Link>)}</p></div>
        </div>);
    }}</Loaded></Card>
  );
}

export default function Demo() {
  const user = useOutletContext();
  const zones = useData('/zones');
  const [form, setForm] = useState({ pincode: '560034', kind: 'storm', hours: 2 });
  const [id, setId] = useState(null);
  const [sure, setSure] = useState(false);
  const [busy, run] = useAction(useToast());
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const start = () => run('start', async () => { const r = await staff.post('/demo/storm', { ...form, hours: Number(form.hours) }); setId(r.id); });
  return (
    <>
      <PageTitle title="Demo console" text="Start a pretend disruption. Only the weather is made up: scoring, claims, fraud checks, payouts and messages all run for real, on the mock payment gateway." />
      <Card title="New disruption"><div className="flex flex-wrap items-end gap-4">
        <Field label="Area"><Select value={form.pincode} onChange={set('pincode')}>{(zones.data || []).map((z) => <option key={z.pincode} value={z.pincode}>{z.area}, {z.city} ({z.workers} workers)</option>)}</Select></Field>
        <Field label="Type"><Select value={form.kind} onChange={set('kind')}>{KINDS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select></Field>
        <Field label="Length"><Select value={form.hours} onChange={set('hours')}>{[1, 2, 3, 4].map((h) => <option key={h} value={h}>{h} hour{h > 1 && 's'}</option>)}</Select></Field>
        <Button onClick={start} busy={busy === 'start'} disabled={!zones.data}>Start</Button>
      </div><p className="text-xs mt-3">It is placed on the latest free afternoon in this area this week, then in the mornings and evenings, and takes about ten seconds to play out.</p></Card>
      {id && <Progress key={id} id={id} />}
      {user.role === 'admin' && <Card title="Start again with fresh data"><p className="text-sm mb-3">Removes every worker, claim and payout, then loads the demo data again.</p>{sure ? <span className="flex gap-2"><Button variant="danger" busy={busy === 'reset'} onClick={async () => { if (await run('reset', () => staff.post('/demo/reset'), 'Fresh demo data loaded')) { setId(null); setSure(false); } }}>Yes, remove everything</Button><Button variant="outline" onClick={() => setSure(false)}>Cancel</Button></span> : <Button variant="outline" onClick={() => setSure(true)}>Reset demo data</Button>}</Card>}
    </>
  );
}
