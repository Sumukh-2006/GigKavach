import { useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, Clock3, Plus, Send, TriangleAlert, WifiOff } from 'lucide-react';
import { staff } from '../api/client';
import { Badge, Button, Card, Loaded, PageTitle } from '../components/common/ui';
import { useLive, useToast } from '../context/live';
import { useAction, useData } from '../hooks/useData';
import { LANGUAGES, time } from '../utils/format';

const digits = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b % 10).join('');
// Numbers starting 00000 don't exist in India, so a real person can never be messaged.
const newPhone = () => `+9100000${1 + Number(digits(1)) % 9}${digits(4)}`;
const pretty = (p) => `${p.slice(0, 3)} ${p.slice(3, 8)} ${p.slice(8)}`;
const TICKS = { queued: [Clock3, 'waiting'], sent: [Check, 'sent'], delivered: [CheckCheck, 'delivered'], read: [CheckCheck, 'read'], failed: [TriangleAlert, 'not delivered'] };
const COMMANDS = ['STATUS', 'START', 'STOP', 'RENEW', 'SHIFT', 'LANG', 'PROFILE', 'HISTORY', 'APPEAL', 'HELP'];

const linkify = (text) => text.split(/(https?:\/\/\S+)/).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer" className="underline text-blue-700 dark:text-blue-300 break-all">{part}</a> : part));

function Bubble({ m, last, onSend }) {
  const mine = m.direction === 'in';
  const [Icon, label] = TICKS[m.status] || TICKS.sent;
  return (
    <div className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
      <div className={`max-w-[85%] rounded-xl px-3 py-2 text-sm shadow whitespace-pre-wrap break-words ${m.channel === 'sms' ? 'bg-blue-50 dark:bg-blue-950 border border-blue-300 dark:border-blue-800' : mine ? 'bg-[#d9fdd3] dark:bg-[#005c4b]' : 'bg-white dark:bg-[#202c33]'} ${m.status === 'failed' ? 'opacity-60' : ''}`}>
        {m.channel === 'sms' && <span className="block text-xs font-semibold mb-1">Text message (chat was offline)</span>}
        {linkify(m.body)}
        <span className="flex justify-end items-center gap-1 text-[10px] opacity-70 mt-1">{time(m.created_at)}{!mine && <Icon aria-label={label} className={`w-3.5 h-3.5 ${m.status === 'read' ? 'text-sky-500' : ''}`} />}</span>
      </div>
      {last && m.buttons.length > 0 && <div className="flex flex-wrap gap-2 mt-2 max-w-[85%]">{m.buttons.map((b) => <button key={b.send} type="button" onClick={() => onSend(b.send)} className="px-3 py-1.5 rounded-lg text-sm bg-white dark:bg-[#202c33] text-[#027eb5] dark:text-[#53bdeb] shadow hover:bg-gray-50 dark:hover:bg-gray-700">{b.label}</button>)}</div>}
    </div>
  );
}

function Phone({ phone, name, onJoined }) {
  const { status, subscribe } = useLive();
  const notify = useToast();
  const chat = useData(`/chat/${phone}/messages`, { every: status === 'live' ? 15000 : 2500 });
  const [text, setText] = useState('');
  const [busy, run] = useAction(notify);
  const end = useRef(null);
  const reload = chat.reload;
  useEffect(() => subscribe((e) => { if (e.type === 'chat' && e.phone === phone) reload(); }), [subscribe, phone, reload]);
  const messages = chat.data?.messages || [];
  useEffect(() => { end.current?.scrollTo(0, end.current.scrollHeight); }, [messages.length]);

  const post = (body) => staff.post('/chat/inbound', { phone, text: body, key: crypto.randomUUID() });
  const send = async (body) => { if (!body.trim()) return; if (await run('send', () => post(body))) { setText(''); reload(); setTimeout(reload, 700); } };
  const signUp = () => run('join', async () => {
    for (const step of ['JOIN', '1', '1', '2', digits(12), `demo${phone.slice(-5)}@upi`, '560034', '2', 'PAY']) { await post(step); reload(); }
    onJoined();
  }, 'Signed up. Cover starts in 24 hours, or use “Skip the wait”.');
  const skip = () => run('skip', () => staff.post('/demo/skip-wait', { phone }), 'Cover has started. Now run a storm in Koramangala from the demo console.');
  const offline = chat.data?.offline;

  return (
    <div className="grid lg:grid-cols-[380px_1fr] gap-6 items-start">
      <div className="mx-auto w-full max-w-[380px] rounded-[2rem] border-8 border-gray-800 bg-[#efeae2] dark:bg-[#0b141a] overflow-hidden flex flex-col h-[640px] shadow-2xl">
        <div className="bg-[#008069] dark:bg-[#202c33] text-white px-4 py-3 flex items-center gap-3"><div className="w-9 h-9 rounded-full bg-gigkavach-orange flex items-center justify-center text-xs font-bold">GK</div><div><p className="text-sm font-semibold !text-white">GigKavach</p><p className="text-xs !text-white/80">Chat simulator, as {name}</p></div></div>
        {offline && <p className="bg-gray-800 !text-white text-xs px-4 py-1.5 flex items-center gap-2"><WifiOff className="w-3.5 h-3.5" />This phone is offline</p>}
        <div ref={end} className="flex-1 overflow-y-auto p-3 space-y-3" aria-live="polite"><Loaded from={chat} empty="Type JOIN to sign up, or HELP for commands." isEmpty={(d) => !d.messages.length}>{() => messages.map((m, i) => <Bubble key={m.id} m={m} last={i === messages.length - 1} onSend={send} />)}</Loaded></div>
        <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="p-2 flex gap-2 bg-[#f0f2f5] dark:bg-[#202c33]"><input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Type a message" className="flex-1 min-w-0 px-4 py-2 rounded-full text-sm bg-white dark:!bg-[#2a3942] focus:outline-none focus:ring-2 focus:ring-gigkavach-orange" /><button type="submit" aria-label="Send" disabled={Boolean(busy)} className="w-10 h-10 rounded-full bg-[#008069] text-white flex items-center justify-center disabled:opacity-50"><Send className="w-4 h-4" /></button></form>
      </div>
      <div className="space-y-6">
        <Card title="Quick commands"><div className="flex flex-wrap gap-2">{COMMANDS.map((c) => <button key={c} type="button" className="filter-chip inactive !py-1.5" onClick={() => send(c)}>{c}</button>)}</div></Card>
        <Card title="Try it"><div className="flex flex-wrap gap-3">
          <Button onClick={signUp} busy={busy === 'join'}>Sign up in one click</Button>
          <Button variant="outline" onClick={skip} busy={busy === 'skip'}>Skip the wait</Button>
          <Button variant={offline ? 'primary' : 'outline'} busy={busy === 'offline'} onClick={() => run('offline', async () => { await staff.put(`/chat/${phone}/offline`, { offline: !offline }); await reload(); })}><WifiOff className="w-4 h-4" />{offline ? 'Put phone back online' : 'Take phone offline'}</Button>
        </div><ul className="text-sm list-disc pl-5 mt-4 space-y-1 text-gray-600 dark:text-gray-300"><li>One click fills in a made-up ID, UPI ID and Koramangala as the area.</li><li>New cover starts after 24 hours. Skipping the wait works only for simulator workers.</li><li>While a phone is offline, messages arrive as text messages instead.</li><li>A UPI ID ending in <code>@fail</code> makes payouts fail, to show retries and holds. Send a correct one to fix it.</li></ul></Card>
      </div>
    </div>
  );
}

export default function Simulator() {
  const contacts = useData('/chat/contacts');
  const [open, setOpen] = useState(null);
  const start = () => { const phone = newPhone(); setOpen({ phone, name: pretty(phone) }); };
  return (
    <>
      <PageTitle title="Chat simulator" text="This stands in for WhatsApp. Messages go through the same sign-up, commands and delivery queue a real chat would."><Button onClick={start}><Plus className="w-4 h-4" />New worker</Button></PageTitle>
      {open && <Phone key={open.phone} phone={open.phone} name={open.name} onJoined={contacts.reload} />}
      <Card title={open ? 'Switch to another worker' : 'Chat as an existing worker'}><Loaded from={contacts} empty="No sample workers yet">{(list) => <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-80 overflow-y-auto">{list.map((c) => <button key={c.phone} type="button" onClick={() => { setOpen(c); window.scrollTo?.({ top: 0 }); }} className={`text-left p-3 rounded-lg border text-sm ${open?.phone === c.phone ? 'border-gigkavach-orange' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}><span className="flex justify-between gap-2 font-medium">{c.name}<Badge>{LANGUAGES[c.language]}</Badge></span><span className="block text-xs mt-1 text-gray-500 dark:text-gray-400">{c.label} · {c.area}</span></button>)}</div>}</Loaded></Card>
    </>
  );
}
