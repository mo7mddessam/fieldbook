import { useCallback, useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { Empty, Spinner, Badge, toast } from '../components/ui.jsx';
import Pitch from '../components/Pitch.jsx';
import { FORMATS, addDays, fmtDayShort, fmtTimeISO, fmtDateISO, money, num, today } from '../utils.js';
import { decide, holdsNow } from './shared.jsx';

const Kpi = ({ label, value, tone }) => <div className={`kpi ${tone || ''}`}><span>{label}</span><b>{value}</b></div>;

export default function Overview() {
  const [stats, setStats] = useState(null);
  const [pending, setPending] = useState([]);
  const [todayList, setTodayList] = useState([]);

  const load = useCallback(async () => {
    try {
      const t = today();
      const [s, p, d] = await Promise.all([
        api('/bookings/stats'),
        api('/bookings?status=pending'),
        api(`/bookings?from=${t}&to=${addDays(t, 1)}`),
      ]);
      setStats(s); setPending(p.slice().reverse()); setTodayList(d.filter((b) => ['pending', 'confirmed'].includes(b.status)).reverse());
    } catch (err) { toast(err.message, 'err'); }
  }, []);
  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, [load]);

  if (!stats) return <Spinner />;

  const occupied = new Set();
  todayList.filter((b) => b.status === 'confirmed' && holdsNow(b)).forEach((b) => (b.format === '11' ? ['5', '7', '11'] : [b.format]).forEach((f) => occupied.add(f)));
  const chart = stats.days.map((d) => ({ ...d, label: fmtDayShort(d.date) }));
  const maxFmt = Math.max(1, ...Object.values(stats.by_format));

  return (
    <>
      <header className="admin-head"><h1>نظرة عامة</h1><span className="muted">بتتحدث لوحدها كل 30 ثانية</span></header>

      <div className="kpis">
        <Kpi label="حجوزات النهارده" value={num(stats.today_bookings)} />
        <Kpi label="مستنية تأكيدك" value={num(stats.pending)} tone={stats.pending ? 'hot' : ''} />
        <Kpi label="إيراد الشهر" value={money(stats.month_revenue)} tone="gold" />
        <Kpi label="حجوزات الشهر" value={num(stats.month_bookings)} />
      </div>

      <div className="grid-2">
        <section className="card">
          <h3>الملعب دلوقتي</h3>
          <Pitch occupied={[...occupied]} compact />
          <p className="muted small">{occupied.size ? 'المناطق الحمرا فيها لعب دلوقتي.' : 'الملعب فاضي دلوقتي.'}</p>
        </section>

        <section className="card">
          <h3>تستنى تأكيدك <b className="count">{pending.length}</b></h3>
          {pending.length === 0 ? <Empty title="مفيش حجوزات معلّقة" /> : (
            <ul className="queue">
              {pending.slice(0, 6).map((b) => (
                <li key={b.id}>
                  <div><b>{b.player_name}</b><span className="muted">{FORMATS[b.format]?.name} · {fmtDateISO(b.start_at)} · {fmtTimeISO(b.start_at)}</span></div>
                  <div className="acts">
                    <button className="btn lamp sm" onClick={() => decide(b.id, 'confirm', load)}>تأكيد</button>
                    <button className="btn ghost sm" onClick={() => decide(b.id, 'reject', load)}>رفض</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <h3>الإيراد آخر 14 يوم</h3>
        <div className="chart" dir="ltr">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={chart} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffc24b" stopOpacity={0.55} /><stop offset="100%" stopColor="#ffc24b" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="rgba(233,241,235,.08)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#8fa597', fontSize: 11 }} tickLine={false} axisLine={false} interval={1} />
              <YAxis tick={{ fill: '#8fa597', fontSize: 11 }} tickLine={false} axisLine={false} width={44} />
              <Tooltip contentStyle={{ background: '#0b1b13', border: '1px solid rgba(233,241,235,.15)', borderRadius: 10, direction: 'rtl' }} labelStyle={{ color: '#e9f1eb' }} formatter={(v, n) => [n === 'revenue' ? money(v) : v, n === 'revenue' ? 'الإيراد' : 'الحجوزات']} />
              <Area type="monotone" dataKey="revenue" stroke="#ffc24b" strokeWidth={2.4} fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h3>حجوزات الشهر حسب النوع</h3>
          {['5', '7', '11'].map((f) => (
            <div className="meter" key={f}>
              <span>{FORMATS[f].name}</span>
              <div><i style={{ width: `${(stats.by_format[f] / maxFmt) * 100}%` }} /></div>
              <b>{num(stats.by_format[f])}</b>
            </div>
          ))}
        </section>

        <section className="card">
          <h3>حجوزات النهارده</h3>
          {todayList.length === 0 ? <Empty title="مفيش حجوزات النهارده" /> : (
            <ul className="queue">
              {todayList.map((b) => (
                <li key={b.id}>
                  <div><b>{fmtTimeISO(b.start_at)} - {fmtTimeISO(b.end_at)}</b><span className="muted">{b.player_name} · {FORMATS[b.format]?.name}</span></div>
                  <Badge status={b.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
