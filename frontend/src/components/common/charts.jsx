import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useDark } from '../../hooks/useDark';
import { Button } from './ui';

// Checked for colour-blind separation and contrast on both backgrounds.
const inks = (dark) => (dark ? { blue: '#3987e5', orange: '#d95926', text: '#cbd5e1', grid: '#213650', surface: '#0c1c31' } : { blue: '#2a78d6', orange: '#eb6834', text: '#4b5563', grid: '#e5e7eb', surface: '#ffffff' });

/** A chart that can also be read as a table. */
function Frame({ height, head, rows, children }) {
  const [table, setTable] = useState(false);
  return (
    <div>
      {table ? (
        <div className="overflow-auto" style={{ maxHeight: height }}><table className="w-full text-sm"><thead><tr>{head.map((h) => <th key={h} className="text-left py-1 pr-3 text-xs text-gray-500 dark:text-gray-400">{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="py-1 pr-3">{c}</td>)}</tr>)}</tbody></table></div>
      ) : <div style={{ height }}><ResponsiveContainer width="100%" height="100%" debounce={80}>{children}</ResponsiveContainer></div>}
      <div className="text-right mt-1"><Button variant="outline" small className="!px-2 !py-0.5 !text-xs" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</Button></div>
    </div>
  );
}
const tip = (c) => ({ contentStyle: { background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, fontSize: 12 }, labelStyle: { color: c.text }, itemStyle: { color: c.text } });
const axis = (c) => ({ tick: { fill: c.text, fontSize: 11 }, tickLine: false, axisLine: false });

/** Premiums and payouts side by side: the same two colours everywhere. */
export function MoneyBars({ data, x, label, money, height = 260, animated = false }) {
  const c = inks(useDark());
  const grow = { isAnimationActive: animated && !window.matchMedia('(prefers-reduced-motion: reduce)').matches, animationDuration: 420, animationEasing: 'ease-out' };
  return (
    <Frame height={height} head={['Date', 'Premiums', 'Payouts']} rows={data.map((d) => [label(d[x]), money(d.premiums), money(d.payouts)])}>
      <BarChart data={data} barGap={2} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey={x} tickFormatter={label} minTickGap={24} {...axis(c)} />
        <YAxis tickFormatter={money} width={62} {...axis(c)} />
        <Tooltip formatter={money} labelFormatter={label} cursor={{ fill: c.grid, opacity: 0.4 }} {...tip(c)} />
        <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: c.text, fontSize: 12 }}>{v}</span>} />
        <Bar name="Premiums" dataKey="premiums" fill={c.blue} radius={[4, 4, 0, 0]} maxBarSize={18} {...grow} />
        <Bar name="Payouts" dataKey="payouts" fill={c.orange} radius={[4, 4, 0, 0]} maxBarSize={18} {...grow} />
      </BarChart>
    </Frame>
  );
}

export function RankBars({ data, name, value, format, unit }) {
  const c = inks(useDark());
  return (
    <Frame height={Math.max(120, data.length * 44)} head={['', unit]} rows={data.map((d) => [d[name], format(d[value])])}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey={name} width={130} {...axis(c)} />
        <Tooltip formatter={(v) => [format(v), unit]} cursor={{ fill: c.grid, opacity: 0.4 }} {...tip(c)} />
        <Bar dataKey={value} fill={c.blue} radius={[0, 4, 4, 0]} maxBarSize={18} isAnimationActive={false} label={{ position: 'right', fill: c.text, fontSize: 12, formatter: format }} />
      </BarChart>
    </Frame>
  );
}

export function ScoreLine({ data, label, trigger }) {
  const c = inks(useDark());
  return (
    <Frame height={200} head={['Time', 'Score']} rows={data.map((d) => [label(d.at), d.score])}>
      <LineChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={c.grid} />
        <XAxis dataKey="at" tickFormatter={label} minTickGap={40} {...axis(c)} />
        <YAxis domain={[0, 100]} width={30} {...axis(c)} />
        <Tooltip labelFormatter={label} {...tip(c)} />
        <ReferenceLine y={trigger} stroke={c.text} strokeDasharray="4 4" label={{ value: `Pays from ${trigger}`, position: 'insideTopLeft', fill: c.text, fontSize: 11 }} />
        <Line name="Score" dataKey="score" stroke={c.blue} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
      </LineChart>
    </Frame>
  );
}
