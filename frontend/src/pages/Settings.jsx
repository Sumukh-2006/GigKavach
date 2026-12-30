import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { staff } from '../api/client';
import { Foil } from '../components/common/Foil';
import { Badge, Button, Card, Cell, Field, Input, Loaded, PageTitle, Select, Table } from '../components/common/ui';
import { useToast } from '../context/live';
import { useAction, useData } from '../hooks/useData';
import { at, date } from '../utils/format';

function Rules({ saved, reload, admin }) {
  const [s, setS] = useState(saved);
  const [busy, run] = useAction(useToast());
  const plan = (i, key) => (e) => setS({ ...s, plans: s.plans.map((p, j) => (j === i ? { ...p, [key]: e.target.value } : p)) });
  const save = async (e) => {
    e.preventDefault();
    const body = { trigger_score: Number(s.trigger_score), loss_ratio_alert: Number(s.loss_ratio_alert), city_baseline: Object.fromEntries(Object.entries(s.city_baseline).map(([k, v]) => [k, Number(v)])), plans: s.plans.map((p) => ({ code: p.code, weekly_price: Number(p.weekly_price), coverage_pct: Number(p.coverage_pct) })) };
    if (await run('save', () => staff.put('/settings', body), 'Settings saved')) reload();
  };
  return (
    <form onSubmit={save}><fieldset disabled={!admin} className="space-y-6 min-w-0">
      <Card title="Plans"><div className="plan-cards">{s.plans.map((p) => <Foil key={p.code} plan={p.name.split(' ').at(-1)} name={p.name} title={`₹${p.weekly_price || 0} a week`} pct={p.coverage_pct || 0} note="of daily earnings" />)}</div><Table head={['Plan', 'Weekly price (₹)', 'Pays up to (% of daily earnings)']}>{s.plans.map((p, i) => <tr key={p.code}><Cell>{p.name}</Cell><Cell><Input type="number" min="1" max="1000" step="1" required aria-label={`${p.name} price`} value={p.weekly_price} onChange={plan(i, 'weekly_price')} className="!w-28" /></Cell><Cell><Input type="number" min="1" max="100" required aria-label={`${p.name} cover`} value={p.coverage_pct} onChange={plan(i, 'coverage_pct')} className="!w-28" /></Cell></tr>)}</Table><p className="text-xs mt-3">New prices apply from the next purchase. Cover already bought doesn&apos;t change.</p></Card>
      <Card title="Rules"><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Field label="Score that starts cover (30–95)"><Input type="number" min="30" max="95" required value={s.trigger_score} onChange={(e) => setS({ ...s, trigger_score: e.target.value })} /></Field>
        <Field label="Warn when payouts pass this % of premiums"><Input type="number" min="10" max="200" required value={s.loss_ratio_alert} onChange={(e) => setS({ ...s, loss_ratio_alert: e.target.value })} /></Field>
        {Object.entries(s.city_baseline).map(([city, v]) => <Field key={city} label={`${city}: usual daily earnings for new workers (₹)`}><Input type="number" min="100" max="5000" required value={v} onChange={(e) => setS({ ...s, city_baseline: { ...s.city_baseline, [city]: e.target.value } })} /></Field>)}
      </div></Card>
      {admin && <Button type="submit" busy={busy === 'save'}>Save changes</Button>}
    </fieldset></form>
  );
}

function Calendar({ admin }) {
  const list = useData('/calendar');
  const [busy, run] = useAction(useToast());
  const add = async (e) => { e.preventDefault(); const form = e.target; if (await run('add', () => staff.post('/calendar', Object.fromEntries(new FormData(form))), 'Date added')) { form.reset(); list.reload(); } };
  return (
    <Card title="Calendar"><p className="text-sm mb-4">Festival weeks are left out of a worker&apos;s usual earnings. Events known in advance, such as an announced strike, aren&apos;t covered.</p>
      <Loaded from={list} empty="No dates yet">{(rows) => <Table head={['Name', 'Type', 'City', 'Dates', '']}>{rows.map((r) => <tr key={r.id}><Cell>{r.name}</Cell><Cell><Badge kind={r.kind === 'festival' ? 'info' : 'warning'}>{r.kind === 'festival' ? 'Festival' : 'Known in advance'}</Badge></Cell><Cell>{r.city === '*' ? 'All' : r.city}</Cell><Cell>{date(r.start_date)}{r.end_date !== r.start_date && ` to ${date(r.end_date)}`}</Cell><Cell>{admin && <Button small variant="outline" busy={busy === r.id} onClick={async () => { if (await run(r.id, () => staff.delete(`/calendar/${r.id}`), 'Date removed')) list.reload(); }}>Remove</Button>}</Cell></tr>)}</Table>}</Loaded>
      {admin && <form onSubmit={add} className="flex flex-wrap items-end gap-3 mt-4"><Field label="Name"><Input name="name" required minLength={2} maxLength={120} /></Field><Field label="Type"><Select name="kind"><option value="festival">Festival</option><option value="scheduled">Known in advance</option></Select></Field><Field label="City"><Select name="city"><option value="*">All</option>{['Bengaluru', 'Chennai', 'Delhi', 'Mumbai'].map((c) => <option key={c}>{c}</option>)}</Select></Field><Field label="From"><Input name="start_date" type="date" required /></Field><Field label="To"><Input name="end_date" type="date" required /></Field><Button type="submit" busy={busy === 'add'}>Add</Button></form>}
    </Card>
  );
}

function FailedJobs({ admin }) {
  const list = useData('/jobs/dead');
  const [busy, run] = useAction(useToast());
  return <Card title="Failed jobs"><Loaded from={list} empty="None. A job lands here after five failed tries.">{(rows) => <Table head={['Job', 'Problem', 'Tries', 'Last try', '']}>{rows.map((j) => <tr key={j.id}><Cell>{j.job}</Cell><Cell className="max-w-sm break-words">{j.last_error}</Cell><Cell>{j.attempts}</Cell><Cell>{at(j.updated_at)}</Cell><Cell>{admin && <Button small busy={busy === j.id} onClick={async () => { if (await run(j.id, () => staff.post(`/jobs/${j.id}/retry`), 'Job queued again')) list.reload(); }}>Try again</Button>}</Cell></tr>)}</Table>}</Loaded></Card>;
}

function Activity() {
  const list = useData('/activity');
  return <Card title="Recent admin activity"><Loaded from={list} empty="Nothing yet">{(rows) => <ul className="text-sm space-y-2 max-h-64 overflow-y-auto">{rows.map((r, i) => <li key={i}><span className="text-gray-500 dark:text-gray-400">{at(r.created_at)}</span> {r.action.replaceAll('_', ' ')} <span className="text-xs break-all">{r.detail}</span></li>)}</ul>}</Loaded></Card>;
}

export default function Settings() {
  const admin = useOutletContext().role === 'admin';
  const settings = useData('/settings', { every: 1e8 });
  return (
    <>
      <PageTitle title="Settings" text={admin ? 'Changes are saved in the database and used from the next check.' : 'Visitors can look but not change anything.'} figure={settings.data && { shape: 'ring', value: settings.data.trigger_score, fill: settings.data.trigger_score, label: 'Score that starts cover' }} />
      <Loaded from={settings}>{(s) => <Rules saved={s} reload={settings.reload} admin={admin} />}</Loaded>
      <Calendar admin={admin} /><FailedJobs admin={admin} />{admin && <Activity />}
    </>
  );
}
