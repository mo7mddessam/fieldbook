import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Deposit from '../components/Deposit.jsx';
import { Badge, Countdown, Empty, Field, Spinner, toast } from '../components/ui.jsx';
import { FORMATS, durText, fmtDateISO, fmtTimeISO, money } from '../utils.js';

function TelegramCard() {
  const { user, refresh } = useAuth();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    if (!waiting) return;
    let n = 0;
    const i = setInterval(async () => {
      n += 1;
      const me = await refresh();
      if (me?.telegram_linked) { toast('تم ربط تليجرام'); setWaiting(false); }
      if (n > 40) setWaiting(false);
    }, 3000);
    return () => clearInterval(i);
  }, [waiting, refresh]);

  const link = async () => {
    try {
      const { url } = await api('/user/telegram-link', { method: 'POST' });
      window.open(url, '_blank', 'noopener');
      setWaiting(true);
    } catch (err) { toast(err.message, 'err'); }
  };

  return (
    <div className={`tg ${user.telegram_linked ? 'ok' : ''}`}>
      <div>
        <b>{user.telegram_linked ? 'تليجرام مربوط' : 'اربط تليجرام'}</b>
        <p className="muted">{user.telegram_linked ? 'هتوصلك إشعارات الحجز، ومنه بتسترجع الباسورد لو نسيته.' : 'عشان يوصلك تأكيد الحجز، وتقدر تسترجع الباسورد لو نسيته.'}</p>
      </div>
      {!user.telegram_linked && <button className="btn lamp" onClick={link} disabled={waiting}>{waiting ? 'في انتظار الربط...' : 'اربط دلوقتي'}</button>}
    </div>
  );
}

function ProfileCard() {
  const { user, refresh } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', current_password: '', password: '' });
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const start = () => { setForm({ name: user.name, current_password: '', password: '' }); setOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    const body = { name: form.name.trim() };
    if (form.password) Object.assign(body, { password: form.password, current_password: form.current_password });
    setBusy(true);
    try {
      await api('/user/me', { method: 'PATCH', body });
      await refresh();
      toast('تم حفظ بياناتك');
      setOpen(false);
    } catch (err) { toast(err.message, 'err'); } finally { setBusy(false); }
  };

  return (
    <div className="panel profile">
      <div className="sec-head">
        <div><h3>بياناتي</h3><p className="muted">{user.name} · {user.phone}</p></div>
        {!open && <button className="btn lamp sm" onClick={start}>تعديل</button>}
      </div>
      {open && (
        <form onSubmit={save}>
          <Field label="الاسم"><input value={form.name} onChange={set('name')} required minLength={2} maxLength={100} /></Field>
          <Field label="رقم الموبايل" hint="الرقم مينفعش يتغير، كلّم الإدارة لو محتاج"><input value={user.phone} disabled /></Field>
          <Field label="باسورد جديد" hint="سيبه فاضي لو مش عايز تغيره"><input type="password" value={form.password} onChange={set('password')} minLength={6} maxLength={72} autoComplete="new-password" /></Field>
          {form.password && <Field label="الباسورد الحالي"><input type="password" value={form.current_password} onChange={set('current_password')} required autoComplete="current-password" /></Field>}
          <div className="acts">
            <button className="btn lamp" disabled={busy}>{busy ? 'ثواني...' : 'حفظ'}</button>
            <button type="button" className="btn ghost" onClick={() => setOpen(false)}>إلغاء</button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function Me() {
  const { user } = useAuth();
  const [list, setList] = useState(null);
  const [center, setCenter] = useState(null);

  useEffect(() => { api('/fields/center').then(setCenter).catch(() => {}); }, []);

  const load = useCallback(() => api('/bookings/me').then(setList).catch((e) => toast(e.message, 'err')), []);
  useEffect(() => { load(); const i = setInterval(load, 20000); return () => clearInterval(i); }, [load]);

  const cancel = async (b) => {
    if (!window.confirm('متأكد إنك عايز تلغي الحجز ده؟')) return;
    try { await api(`/bookings/${b.id}/cancel`, { method: 'PATCH' }); toast('تم إلغاء الحجز'); load(); } catch (err) { toast(err.message, 'err'); }
  };

  const now = Date.now();
  const upcoming = (list || []).filter((b) => ['pending', 'confirmed'].includes(b.status) && new Date(b.end_at) > now).reverse();
  const past = (list || []).filter((b) => !upcoming.includes(b));

  const Card = ({ b, canCancel }) => (
    <article className={`bk ${b.status}`}>
      <div className="bk-main">
        <b>{FORMATS[b.format]?.name}</b>
        <span>{fmtDateISO(b.start_at)}</span>
        <span>{fmtTimeISO(b.start_at)} - {fmtTimeISO(b.end_at)} ({durText((new Date(b.end_at) - new Date(b.start_at)) / 60000)})</span>
      </div>
      <div className="bk-side">
        <Badge status={b.status} />
        <b>{money(b.total_price)}</b>
        {b.status === 'pending' && <small className="muted">يتلغي تلقائي بعد <Countdown to={b.expires_at} /></small>}
        {b.deposit_paid ? <small className="muted">العربون وصل ✓</small> : b.deposit_amount && ['pending', 'confirmed'].includes(b.status) ? <small className="muted">العربون {money(b.deposit_amount)} لسه متأكدش</small> : null}
        {b.fixed_id && <small className="muted">ميعاد ثابت، للتعديل كلّم الإدارة</small>}
        {b.manual && <small className="muted">حجز من الإدارة، للتعديل كلّمهم</small>}
        {canCancel && !b.fixed_id && !b.manual && <button className="btn ghost sm" onClick={() => cancel(b)}>إلغاء</button>}
      </div>
      {canCancel && b.status === 'pending' && <Deposit booking={b} deposit={center?.deposit} policy={center?.refund_policy} name={user.name} />}
    </article>
  );

  return (
    <section className="wrap narrow">
      <h1>أهلاً يا {user.name}</h1>
      <ProfileCard />
      <TelegramCard />
      <div className="sec-head"><h2>حجوزاتك الجاية</h2><Link to="/book" className="btn lamp sm">حجز جديد</Link></div>
      {!list ? <Spinner /> : upcoming.length === 0 ? <Empty title="مفيش حجوزات جاية">اختار ميعاد وابدأ.</Empty> : <div className="bks">{upcoming.map((b) => <Card key={b.id} b={b} canCancel />)}</div>}
      {past.length > 0 && <><h2>السابقة</h2><div className="bks">{past.map((b) => <Card key={b.id} b={b} />)}</div></>}
    </section>
  );
}
