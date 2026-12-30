import { useCallback, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { staff } from '../api/client';
import { Badge, Button, Card, Cell, Drawer, Facts, Input, Loaded, PageTitle, Pager, Simulated, Stat, Stats, Table, Tabs } from '../components/common/ui';
import { Trip } from '../components/common/Trip';
import { useToast } from '../context/live';
import { useAction, useData } from '../hooks/useData';
import { at, CAUSES, PAYOUT, rupees, rupeesExact, titled } from '../utils/format';

const TABS = [['', 'All'], ['paid', 'Paid'], ['retrying', 'Trying again'], ['on_hold', 'On hold'], ['lapsed', 'Lapsed']];
const CAN_RETRY = ['on_hold', 'retrying', 'lapsed'];

const SAYS = { queued: 'Saved in the database, waiting for a worker process', sending: 'Handed to the payment gateway', retrying: 'The gateway said no, so it will be tried again', paid: 'The money reached the UPI ID', on_hold: 'Waiting for a correct UPI ID or a person', lapsed: 'Nobody could be paid in time', cancelled: 'Stopped before any money moved' };
const GOOD = { paid: 'good', retrying: 'bad', on_hold: 'bad', lapsed: 'bad' };

function PayoutDetail({ id, onClose }) {
  const payout = useData(`/payouts/${id}`, { on: ['payouts'] });
  return (
    <Drawer title="Payout history" onClose={onClose}><Loaded from={payout}>{(p) => (
      <div className="space-y-6">
        <Facts rows={[['Amount', rupeesExact(p.amount)], ['Status', PAYOUT[p.status][0]], p.last_error && ['Last problem', p.last_error]]} />
        {p.audit.length > 0 && <Trip label="The payout, step by step" steps={p.audit.map((a) => ({ title: PAYOUT[a.new_status]?.[0] || titled(a.new_status), text: `${SAYS[a.new_status] || ''}. ${at(a.created_at)}`, kind: GOOD[a.new_status] }))} />}
        <div><h3 className="text-sm mb-2">Tries</h3><Table head={['Try', 'Result', 'Detail', 'Time']}>{p.attempts.map((a, i) => <tr key={i}><Cell>{a.attempt_no}</Cell><Cell>{titled(a.outcome)}</Cell><Cell className="break-all">{a.detail}</Cell><Cell>{at(a.created_at)}</Cell></tr>)}</Table></div>
        <div><h3 className="text-sm mb-2">Status changes (written by the database itself)</h3><ol className="text-sm space-y-1">{p.audit.map((a, i) => <li key={i}>{at(a.created_at)}: {a.old_status ? `${titled(a.old_status)} → ` : ''}{titled(a.new_status)}</li>)}</ol></div>
      </div>)}</Loaded></Drawer>
  );
}

export default function Payouts() {
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(null);
  const user = useOutletContext();
  const status = params.get('status') || '', q = params.get('q') || '', page = Number(params.get('page')) || 1;
  const go = (next) => setParams(Object.fromEntries(Object.entries({ status, q, page: 1, ...next }).filter(([, v]) => v && v !== 1)));
  const list = useData(`/payouts?page=${page}&size=20${status && `&status=${status}`}${q && `&q=${encodeURIComponent(q)}`}`, { on: ['payouts'] });
  const [busy, run] = useAction(useToast());
  const retry = async (id) => { if (await run(id, () => staff.post(`/payouts/${id}/retry`), 'Payout queued')) list.reload(); };
  const close = useCallback(() => setOpen(null), []);
  const total = (name) => list.data?.by_status[name] || { count: 0, amount: 0 };
  return (
    <>
      <PageTitle title="Payouts" text="A payout is saved before it is sent, and one claim can never be paid twice." figure={list.data && { shape: 'text', value: rupees(total('paid').amount), label: `Paid so far, in ${total('paid').count} payouts` }} />
      <Stats>{[['retrying', 'warn'], ['on_hold', 'warn'], ['lapsed', 'bad']].map(([k, kind]) => <Stat key={k} label={PAYOUT[k][0]} value={rupees(total(k).amount)} note={`${total(k).count} payouts`} kind={total(k).count ? kind : 'good'} />)}</Stats>
      <Card>
        <div className="flex flex-wrap justify-between gap-3 mb-4"><Tabs value={status} onChange={(v) => go({ status: v })} options={TABS} />
          <form onSubmit={(e) => { e.preventDefault(); go({ q: new FormData(e.target).get('q').trim() }); }}><Input key={q} name="q" defaultValue={q} aria-label="Search payouts" placeholder="Worker or reference, then Enter" className="sm:!w-72" /></form></div>
        <Loaded from={list} empty="No payouts here" isEmpty={(d) => !d.items.length}>{(d) => (
          <>
            <Table head={['Worker', 'Cause', 'Amount', 'Status', 'Time', 'Reference', '']}>{d.items.map((p) => (
              <tr key={p.id}><Cell><span className="block font-medium">{p.worker}</span><span className="text-xs text-gray-500 dark:text-gray-400">{p.upi_id}</span></Cell><Cell>{CAUSES[p.cause]}, {p.area}</Cell><Cell>{rupeesExact(p.amount)}{p.part === 'balance' && <span className="block text-xs">second half</span>}</Cell>
                <Cell><span className="flex gap-1"><Badge kind={PAYOUT[p.status][1]}>{PAYOUT[p.status][0]}</Badge><Simulated when={p.is_simulated} /></span>{p.status !== 'paid' && p.last_error && <span className="block text-xs mt-1 max-w-[200px]">{p.last_error}</span>}</Cell>
                <Cell className="whitespace-nowrap">{at(p.paid_at || p.created_at)}</Cell><Cell className="font-mono text-xs">{p.gateway_ref || '–'}</Cell>
                <Cell><span className="flex gap-2"><Button variant="outline" small onClick={() => setOpen(p.id)}>History</Button>{user.role === 'admin' && CAN_RETRY.includes(p.status) && <Button small busy={busy === p.id} onClick={() => retry(p.id)}>Send again</Button>}</span></Cell></tr>))}</Table>
            <Pager data={d} onPage={(n) => go({ page: n })} />
          </>)}</Loaded>
      </Card>
      {open && <PayoutDetail id={open} onClose={close} />}
    </>
  );
}
