import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Badge, Countdown, Empty, Spinner, toast } from '../components/ui.jsx';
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

export default function Me() {
  const { user } = useAuth();
  const [list, setList] = useState(null);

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
        {b.fixed_id && <small className="muted">ميعاد ثابت، للتعديل كلّم الإدارة</small>}
        {canCancel && !b.fixed_id && <button className="btn ghost sm" onClick={() => cancel(b)}>إلغاء</button>}
      </div>
    </article>
  );

  return (
    <section className="wrap narrow">
      <h1>أهلاً يا {user.name}</h1>
      <TelegramCard />
      <div className="sec-head"><h2>حجوزاتك الجاية</h2><Link to="/book" className="btn lamp sm">حجز جديد</Link></div>
      {!list ? <Spinner /> : upcoming.length === 0 ? <Empty title="مفيش حجوزات جاية">اختار ميعاد وابدأ.</Empty> : <div className="bks">{upcoming.map((b) => <Card key={b.id} b={b} canCancel />)}</div>}
      {past.length > 0 && <><h2>السابقة</h2><div className="bks">{past.map((b) => <Card key={b.id} b={b} />)}</div></>}
    </section>
  );
}
