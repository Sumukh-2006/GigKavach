import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useSearchParams } from 'react-router-dom';
import { ScoreLine } from '../components/common/charts';
import { Badge, Card, Cell, Drawer, Facts, Loaded, PageTitle, Simulated, Table } from '../components/common/ui';
import { useData } from '../hooks/useData';
import { at, CAUSES, number, severity } from '../utils/format';

const SIGNALS = { weather: 'Rain', aqi: 'Air quality', heat: 'Heat', social: 'Civil disruption', platform: 'Delivery platform' };

function ZoneMap({ zones, onPick }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => {
    map.current = L.map(box.current, { scrollWheelZoom: false, zoomSnap: 0.2 }).setView([20.8, 78.5], 4.6);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors', maxZoom: 18 }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);
  useEffect(() => {
    layer.current.clearLayers();
    zones.forEach((z) => {
      const [label, colour] = severity(z.score);
      L.circleMarker([z.lat, z.lng], { radius: 8 + Math.min(10, z.workers / 4), color: '#fff', weight: 2, fillColor: colour, fillOpacity: 0.85 })
        .bindTooltip(`${z.area}: ${z.score ?? 'no data'} (${label})`).on('click', () => pick.current(z.pincode)).addTo(layer.current);
    });
  }, [zones]);
  const cities = [...new Map(zones.map((z) => [z.city, z])).values()];
  return (
    <>
      <div className="flex flex-wrap gap-2 mb-3">{[['All India', [20.8, 78.5], 4.6], ...cities.map((z) => [z.city, [z.lat, z.lng], 11])].map(([name, at_, zoom]) => <button key={name} type="button" className="filter-chip inactive !py-1" onClick={() => map.current.setView(at_, zoom)}>{name}</button>)}</div>
      <div ref={box} className="h-[420px] rounded-xl z-0" aria-label="Map of covered areas" />
    </>
  );
}

function ZoneDetail({ pincode, onClose }) {
  const zone = useData(`/zones/${pincode}`, { on: ['dci'] });
  const settings = useData('/settings');
  return (
    <Drawer title={zone.data ? `${zone.data.area}, ${zone.data.city}` : 'Area'} onClose={onClose}><Loaded from={zone}>{(z) => (
      <div className="space-y-6">
        <div className="flex items-center gap-3"><span className="text-4xl font-bold">{z.score ?? '–'}</span><Badge kind={severity(z.score)[2]}>{severity(z.score)[0]}</Badge><Simulated when={z.simulated} /></div>
        <p className="text-sm">Checked {at(z.checked_at)} using {z.signals_used ?? 0} of 5 signals. {z.signals.platform == null && 'Delivery platforms share no public data, so that signal is used only in simulated runs.'}</p>
        <div className="space-y-2">{Object.entries(SIGNALS).map(([key, name]) => { const v = z.signals[key]; const old = z.detail[key]?.old; return (
          <div key={key} className="text-sm"><div className="flex justify-between"><span>{name}{old && ' (older reading)'}</span><span className="font-medium">{v == null ? 'No data' : v}</span></div><div className="severity-bar mt-1"><div className="severity-fill" style={{ width: `${v ?? 0}%`, background: severity(v)[1] }} /></div></div>); })}</div>
        <Facts rows={[z.detail.weather && ['Rain and temperature', `${z.detail.weather.rain} mm/h, ${z.detail.weather.temp}°C (${z.detail.weather.source})`], z.detail.aqi && ['Air quality index', `${z.detail.aqi.aqi} (${z.detail.aqi.source})`], z.detail.official && ['Official alert', z.detail.official], ['Registered workers', number(z.workers)]]} />
        {z.detail.social?.headlines?.length > 0 && <div className="text-sm"><h3 className="text-sm mb-1">Headlines counted</h3><ul className="list-disc pl-5">{z.detail.social.headlines.map((h) => <li key={h}>{h}</li>)}</ul></div>}
        <div><h3 className="text-sm mb-2">Score, last 7 days</h3>{z.history.length ? <ScoreLine data={z.history} label={at} trigger={settings.data?.trigger_score ?? 65} /> : <p className="text-sm">No checks yet.</p>}</div>
        <div><h3 className="text-sm mb-2">Past disruptions</h3><Loaded from={{ data: z.events }} empty="None recorded">{(events) => <Table head={['Started', 'Cause', 'Peak', '']}>{events.map((e) => <tr key={e.id}><Cell>{at(e.started_at)}</Cell><Cell>{CAUSES[e.cause]}</Cell><Cell>{e.peak_score}</Cell><Cell>{e.excluded_reason ? <Badge>Not covered</Badge> : <Simulated when={e.is_simulated} />}</Cell></tr>)}</Table>}</Loaded></div>
      </div>)}</Loaded></Drawer>
  );
}

export default function Heatmap() {
  const zones = useData('/zones', { on: ['dci'] });
  const [params, setParams] = useSearchParams();
  const pick = (pincode) => setParams({ area: pincode });
  return (
    <>
      <PageTitle title="Heatmap" text="Each area is scored from 0 to 100 every five minutes. Cover starts paying at the trigger score." />
      <Loaded from={zones} empty="No areas set up">{(list) => (
        <>
          <Card><ZoneMap zones={list} onPick={pick} /><div className="flex flex-wrap gap-4 mt-3 text-xs">{[20, 50, 70, 90].map((s) => <span key={s} className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full" style={{ background: severity(s)[1] }} />{severity(s)[0]}</span>)}<span>A bigger circle means more workers.</span></div></Card>
          <Card title="All areas"><Table head={['Area', 'City', 'Score', 'Workers', 'Checked', '']}>{list.map((z) => (
            <tr key={z.pincode}><Cell><button type="button" onClick={() => pick(z.pincode)} className="text-gigkavach-orange hover:underline">{z.area}</button> <span className="text-xs text-gray-500 dark:text-gray-400">{z.pincode}</span></Cell><Cell>{z.city}</Cell><Cell><Badge kind={severity(z.score)[2]}>{z.score ?? '–'} {severity(z.score)[0]}</Badge></Cell><Cell>{z.workers}</Cell><Cell className="whitespace-nowrap">{at(z.checked_at)}</Cell><Cell><Simulated when={z.simulated} /></Cell></tr>))}</Table></Card>
        </>)}</Loaded>
      {params.get('area') && <ZoneDetail pincode={params.get('area')} onClose={() => setParams({})} />}
    </>
  );
}
