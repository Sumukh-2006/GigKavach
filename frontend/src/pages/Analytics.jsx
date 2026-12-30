import { useState } from 'react';
import { RankBars } from '../components/common/charts';
import { Strip } from '../components/common/Strip';
import { Card, Loaded, PageTitle, Tabs } from '../components/common/ui';
import { useDark } from '../hooks/useDark';
import { useData } from '../hooks/useData';
import { CAUSES, day, number, rupees } from '../utils/format';

/** Each week as a stop on the same road, with what came in beside what went out. */
function Weeks({ weeks }) {
  const dark = useDark(); const top = Math.max(1, ...weeks.flatMap((w) => [w.premiums, w.payouts]));
  const kinds = [['Premiums', 'premiums', dark ? '#3987e5' : '#2a78d6'], ['Payouts', 'payouts', dark ? '#d95926' : '#eb6834']];
  return <Strip label="Weeks, oldest first">{weeks.map((w) => (
    <li key={w.week} className="week"><div className="week-bars" aria-hidden="true">{kinds.map(([, key, colour]) => <i key={key} style={{ height: `${(100 * w[key]) / top}%`, background: colour }} />)}</div>
      <h3>Week of {day(w.week)}</h3>{kinds.map(([name, key, colour]) => <p key={key}><i style={{ background: colour }} />{name} {rupees(w[key])}</p>)}<p>{w.payout_count} payouts</p></li>))}</Strip>;
}

export default function Analytics() {
  const [weeks, setWeeks] = useState('8');
  const data = useData(`/analytics?weeks=${weeks}`, { on: ['payouts'] });
  return (
    <>
      <PageTitle title="Analytics" text="Where the money goes, by week, cause and city." figure={data.data && { shape: 'line', data: data.data.weeks.map((w) => w.payouts), value: '', label: `Payouts, week by week: ${rupees(data.data.weeks.reduce((sum, w) => sum + w.payouts, 0))}` }}><Tabs value={weeks} onChange={setWeeks} options={[['4', '4 weeks'], ['8', '8 weeks']]} /></PageTitle>
      <Loaded from={data}>{(d) => (
        <>
          <Card title="Premiums and payouts by week"><Weeks key={weeks} weeks={d.weeks} /></Card>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card title="Paid by cause"><Loaded from={{ data: d.causes }} empty="No disruptions in this period">{(rows) => <RankBars data={rows.map((c) => ({ ...c, cause: CAUSES[c.cause] }))} name="cause" value="paid" format={rupees} unit="Paid" />}</Loaded></Card>
            <Card title="Paid by city"><Loaded from={{ data: d.cities }} empty="No claims in this period">{(rows) => <RankBars data={rows} name="city" value="paid" format={rupees} unit="Paid" />}</Loaded></Card>
            <Card title="Workers by plan"><RankBars data={d.plans} name="name" value="workers" format={number} unit="Workers" /></Card>
          </div>
        </>)}</Loaded>
    </>
  );
}
