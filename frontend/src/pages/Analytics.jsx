import { useState } from 'react';
import { MoneyBars, RankBars } from '../components/common/charts';
import { Card, Loaded, PageTitle, Tabs } from '../components/common/ui';
import { useData } from '../hooks/useData';
import { CAUSES, day, number, rupees } from '../utils/format';

export default function Analytics() {
  const [weeks, setWeeks] = useState('8');
  const data = useData(`/analytics?weeks=${weeks}`, { on: ['payouts'] });
  return (
    <>
      <PageTitle title="Analytics" text="Where the money goes, by week, cause and city."><Tabs value={weeks} onChange={setWeeks} options={[['4', '4 weeks'], ['8', '8 weeks']]} /></PageTitle>
      <Loaded from={data}>{(d) => (
        <>
          <Card title="Premiums and payouts by week"><MoneyBars data={d.weeks} x="week" label={(w) => `Week of ${day(w)}`} money={rupees} height={300} /></Card>
          <div className="grid lg:grid-cols-3 gap-6">
            <Card title="Paid by cause"><Loaded from={{ data: d.causes }} empty="No disruptions in this period">{(rows) => <RankBars data={rows.map((c) => ({ ...c, cause: CAUSES[c.cause] }))} name="cause" value="paid" format={rupees} unit="Paid" />}</Loaded></Card>
            <Card title="Paid by city"><Loaded from={{ data: d.cities }} empty="No claims in this period">{(rows) => <RankBars data={rows} name="city" value="paid" format={rupees} unit="Paid" />}</Loaded></Card>
            <Card title="Workers by plan"><RankBars data={d.plans} name="name" value="workers" format={number} unit="Workers" /></Card>
          </div>
        </>)}</Loaded>
    </>
  );
}
