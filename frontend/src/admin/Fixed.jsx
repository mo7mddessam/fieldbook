import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Empty, Field, Spinner, toast } from '../components/ui.jsx';
import { DAYS, FORMATS, durText, fmtDay, fromMin, t12, toMin } from '../utils.js';

// من 6 الصبح لحد 5 الفجر (اللي بعد 12 تبع سهرة نفس اليوم)
const STARTS = Array.from({ length: 47 }, (_, i) => 360 + i * 30);
const DURS = [60, 90, 120, 150, 180];
const EMPTY = { player_name: '', player_phone: '', format: '5', day_of_week: '6', start_time: '20:00', duration_minutes: '60' };

export default function Fixed() {
  const [list, setList] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api('/fixed').then(setList).catch((e) => toast(e.message, 'err')), []);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // أي عملية: ننفذها ونحدّث القايمة
  const run = async (path, options, message) => {
    setBusy(true);
    try {
      const result = await api(path, options);
      toast(message);
      await load();
      return result || true;
    } catch (err) {
      toast(err.message, 'err');
      return null;
    } finally { setBusy(false); }
  };

  const add = async (e) => {
    e.preventDefault();
    const body = { ...form, day_of_week: Number(form.day_of_week), duration_minutes: Number(form.duration_minutes) };
    const created = await run('/fixed', { method: 'POST', body }, 'تم تثبيت الميعاد');
    if (!created) return;
    setForm(EMPTY);
    const missed = created.days.filter((d) => d.state === 'unavailable').length;
    if (missed) toast(`فيه ${missed} يوم محجوز أو مقفول، راجعهم تحت`, 'err');
  };

  const cancelAll = (f) => {
    if (!window.confirm(`متأكد إنك عايز تلغي الميعاد الثابت بتاع ${f.player_name} كله؟`)) return;
    run(`/fixed/${f.id}`, { method: 'DELETE' }, 'تم إلغاء الميعاد الثابت');
  };

  const toggle = (f, d) => {
    const skip = d.state === 'booked';
    if (skip && !window.confirm(`تشيل يوم ${fmtDay(d.date)} بس من ميعاد ${f.player_name}؟`)) return;
    run(`/fixed/${f.id}/days/${d.date}/${skip ? 'skip' : 'restore'}`, { method: 'PATCH' }, skip ? 'تم شيل اليوم ده' : 'تم رجوع اليوم');
  };

  return (
    <>
      <header className="admin-head"><h1>المواعيد الثابتة</h1><span className="muted">بتتحجز لوحدها كل أسبوع لمدة 8 أسابيع لقدّام</span></header>

      <section className="card">
        <h3>تثبيت ميعاد جديد</h3>
        <form onSubmit={add}>
          <Field label="الاسم"><input value={form.player_name} onChange={set('player_name')} required minLength={2} /></Field>
          <Field label="رقم الموبايل"><input value={form.player_phone} onChange={set('player_phone')} required inputMode="tel" placeholder="01012345678" /></Field>
          <div className="filters">
            <label>الملعب<select value={form.format} onChange={set('format')}>{['5', '7', '11'].map((k) => <option key={k} value={k}>{FORMATS[k].name}</option>)}</select></label>
            <label>اليوم<select value={form.day_of_week} onChange={set('day_of_week')}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
            <label>من الساعة<select value={form.start_time} onChange={set('start_time')}>{STARTS.map((m) => <option key={m} value={fromMin(m)}>{t12(m)}{m >= 1440 ? ' (بعد نص الليل)' : ''}</option>)}</select></label>
            <label>المدة<select value={form.duration_minutes} onChange={set('duration_minutes')}>{DURS.map((d) => <option key={d} value={d}>{durText(d)}</option>)}</select></label>
          </div>
          <button className="btn lamp" style={{ marginTop: 16 }} disabled={busy}>{busy ? 'ثواني...' : 'ثبّت الميعاد'}</button>
        </form>
      </section>

      {!list ? <Spinner /> : list.length === 0 ? <Empty title="مفيش مواعيد ثابتة لسه" /> : list.map((f) => (
        <section className="card" key={f.id}>
          <h3>{f.player_name}</h3>
          <p className="muted">كل يوم {DAYS[f.day_of_week]} · {t12(f.start_time)} - {t12(toMin(f.start_time) + f.duration_minutes)} · {FORMATS[f.format].name} · {f.player_phone}</p>
          <ul className="queue">
            {f.days.map((d) => (
              <li key={d.date}>
                <div><b>{fmtDay(d.date)}</b><span className="muted">{d.state === 'booked' ? 'محجوز له' : d.state === 'skipped' ? 'اتشال اليوم ده' : 'مقفول أو محجوز لحد تاني'}</span></div>
                {d.state !== 'unavailable' && <button className={`btn sm ${d.state === 'booked' ? 'ghost' : 'lamp'}`} disabled={busy} onClick={() => toggle(f, d)}>{d.state === 'booked' ? 'شيل اليوم ده' : 'رجّع اليوم'}</button>}
              </li>
            ))}
          </ul>
          <button className="btn ghost sm" disabled={busy} onClick={() => cancelAll(f)}>إلغاء الميعاد الثابت كله</button>
        </section>
      ))}
    </>
  );
}
