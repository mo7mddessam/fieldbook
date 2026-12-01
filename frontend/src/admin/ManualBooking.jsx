import { useState } from 'react';
import { api } from '../api.js';
import { Field, toast } from '../components/ui.jsx';
import { FORMATS, durText, fromMin, t12, toISOLocal, today } from '../utils.js';

// من 6 الصبح لحد 5 الفجر (اللي بعد 12 تبع سهرة نفس اليوم)
const STARTS = Array.from({ length: 47 }, (_, i) => 360 + i * 30);
const DURS = [60, 90, 120, 150, 180];
const empty = () => ({ player_name: '', player_phone: '', format: '5', date: today(), start: '1200', duration: '60', deposit_paid: false });

// الأدمن يحجز لعميل كلمه أو حاضر في الملعب
export default function ManualBooking({ onDone }) {
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const start = Number(form.start);
    const body = {
      format: form.format,
      start_at: toISOLocal(form.date, start),
      end_at: toISOLocal(form.date, start + Number(form.duration)),
      player_name: form.player_name,
      player_phone: form.player_phone,
      deposit_paid: form.deposit_paid,
    };
    setBusy(true);
    try {
      await api('/bookings/manual', { method: 'POST', body });
      toast('تم الحجز وهو مؤكد');
      setForm(empty());
      onDone();
    } catch (err) { toast(err.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <form className="card manual" onSubmit={save}>
      <h3>حجز جديد لعميل</h3>
      <div className="cl-form">
        <Field label="الاسم"><input value={form.player_name} onChange={set('player_name')} required minLength={2} maxLength={100} /></Field>
        <Field label="رقم الموبايل"><input value={form.player_phone} onChange={set('player_phone')} required inputMode="tel" placeholder="01012345678" /></Field>
        <Field label="الملعب"><select value={form.format} onChange={set('format')}>{['5', '7', '11'].map((k) => <option key={k} value={k}>{FORMATS[k].name}</option>)}</select></Field>
        <Field label="اليوم"><input type="date" value={form.date} onChange={set('date')} required /></Field>
        <Field label="من الساعة"><select value={form.start} onChange={set('start')}>{STARTS.map((m) => <option key={m} value={m}>{t12(m)}{m >= 1440 ? ' (بعد نص الليل)' : ''}</option>)}</select></Field>
        <Field label="المدة"><select value={form.duration} onChange={set('duration')}>{DURS.map((d) => <option key={d} value={d}>{durText(d)}</option>)}</select></Field>
      </div>
      <label className="sw-toggle"><input type="checkbox" checked={form.deposit_paid} onChange={(e) => setForm({ ...form, deposit_paid: e.target.checked })} /><span>دفع عربون</span></label>
      <div className="acts"><button className="btn lamp" disabled={busy}>{busy ? 'ثواني...' : 'احجز'}</button></div>
    </form>
  );
}
