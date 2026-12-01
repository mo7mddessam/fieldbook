import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, photoUrl } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Spinner, toast } from '../components/ui.jsx';
import Pitch from '../components/Pitch.jsx';
import Deposit from '../components/Deposit.jsx';
import { FORMATS, addDays, cairoParts, durText, dowOf, DAYS, fmtDay, fmtDayShort, fmtTimeISO, fromMin, money, t12, toISOLocal, toMin, today, depositFor } from '../utils.js';

const STEP = 30;
const MIN_DUR = 60;
const DURS = [60, 90, 120, 150, 180];

// الفترات الفاضية + الوقت اللي عدّى النهاردة
function freeRanges(avail, date) {
  if (!avail?.is_open) return [];
  const now = cairoParts();
  // الوقت دلوقتي محسوب من أول اليوم المختار (لو امبارح بنزوّد 24 ساعة)
  const nowMin = date === now.date ? now.minutes : date === addDays(now.date, -1) ? now.minutes + 1440 : -1;
  const floor = nowMin < 0 ? 0 : Math.ceil((nowMin + 1) / STEP) * STEP;
  return avail.free.map((r) => ({ start: Math.max(toMin(r.start), floor), end: toMin(r.end) })).filter((r) => r.end - r.start >= MIN_DUR);
}

function Timeline({ avail, start, dur }) {
  const open = toMin(avail.open_time), close = toMin(avail.close_time), span = close - open;
  const pos = (a, b) => ({ insetInlineStart: `${((a - open) / span) * 100}%`, width: `${((b - a) / span) * 100}%` });
  const ticks = [];
  for (let m = Math.ceil(open / 60) * 60; m <= close; m += 120) ticks.push(m);
  return (
    <div className="tl" aria-hidden="true">
      <div className="tl-bar">
        {avail.busy.map((b, i) => <i key={i} className={`tl-busy ${b.type}`} style={pos(toMin(b.start), toMin(b.end))} />)}
        {start != null && <i className="tl-pick" style={pos(start, start + dur)} />}
      </div>
      <div className="tl-ticks">{ticks.map((m) => <span key={m} style={{ insetInlineStart: `${((m - open) / span) * 100}%` }}>{t12(m)}</span>)}</div>
      <div className="tl-legend"><span><i className="dot free" />فاضي</span><span><i className="dot booked" />محجوز</span><span><i className="dot closed" />مقفول</span></div>
    </div>
  );
}

export default function Book() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const format = ['5', '7', '11'].includes(sp.get('format')) ? sp.get('format') : '5';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('date') || '') ? sp.get('date') : today();

  const [center, setCenter] = useState(null);
  const [avail, setAvail] = useState(null);
  const [start, setStart] = useState(sp.get('start') ? Number(sp.get('start')) : null);
  const [dur, setDur] = useState(sp.get('dur') ? Number(sp.get('dur')) : 60);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [pay, setPay] = useState(null); // اختيار العربون لو اختياري

  const setParam = (k, v) => { const n = new URLSearchParams(sp); n.set(k, v); n.delete('start'); n.delete('dur'); setSp(n, { replace: true }); setStart(null); };

  useEffect(() => { api('/fields/center').then(setCenter).catch(() => {}); }, []);
  useEffect(() => {
    setAvail(null);
    api(`/fields/availability?format=${format}&date=${date}`).then(setAvail).catch((e) => { toast(e.message, 'err'); setAvail({ is_open: false, busy: [], free: [] }); });
  }, [format, date]);

  const ranges = useMemo(() => freeRanges(avail, date), [avail, date]);
  const starts = useMemo(() => ranges.flatMap((r) => { const l = []; for (let m = Math.ceil(r.start / STEP) * STEP; m + MIN_DUR <= r.end; m += STEP) l.push(m); return l; }), [ranges]);
  const range = ranges.find((r) => start != null && start >= r.start && start < r.end);
  const maxDur = range ? range.end - start : 0;
  const durs = DURS.filter((d) => d <= maxDur);
  const validStart = start != null && starts.includes(start);
  const effDur = durs.includes(dur) ? dur : durs[durs.length - 1] || MIN_DUR;

  const pph = format === '11' ? center?.price_11_per_hour : center?.fields.find((f) => f.type === format)?.price_per_hour;
  const total = pph ? (Number(pph) * effDur) / 60 : 0;
  const dep = depositFor(center?.deposit, total);
  const mustPay = Boolean(dep && center.deposit.required);
  const mustChoose = Boolean(dep && !mustPay && pay === null);
  // قبل 6 الصبح بنعرض كمان "الليلة" (سهرة امبارح)
  const lateNight = cairoParts().minutes < 360;
  const days = Array.from({ length: lateNight ? 15 : 14 }, (_, i) => addDays(today(), i - (lateNight ? 1 : 0)));
  const captions = center ? { 5: `${money(center.fields.find((f) => f.type === '5')?.price_per_hour)} / ساعة`, 7: `${money(center.fields.find((f) => f.type === '7')?.price_per_hour)} / ساعة` } : {};

  const submit = async () => {
    if (!user) return nav('/login', { state: { from: `/book?format=${format}&date=${date}&start=${start}&dur=${effDur}` } });
    setBusy(true);
    try {
      const b = await api('/bookings', { method: 'POST', body: { format, start_at: toISOLocal(date, start), end_at: toISOLocal(date, start + effDur), with_deposit: Boolean(dep && (mustPay || pay)) } });
      setDone(b);
    } catch (err) {
      toast(err.message, 'err');
      api(`/fields/availability?format=${format}&date=${date}`).then(setAvail).catch(() => {});
      setStart(null);
    } finally { setBusy(false); }
  };

  if (done) {
    return (
      <section className="wrap narrow done">
        <h1>الحجز اتبعت</h1>
        <p>حجزك <b>{FORMATS[done.format].name}</b> يوم {fmtDay(date)} من {fmtTimeISO(done.start_at)} لـ {fmtTimeISO(done.end_at)} مثبّت لك دلوقتي، مستني تأكيد الإدارة.</p>
        <div className="sum"><span>الإجمالي</span><b>{money(done.total_price)}</b></div>
        <Deposit booking={done} deposit={center?.deposit} policy={center?.refund_policy} name={user?.name} />
        {!user?.telegram_linked && <p className="muted">اربط تليجرام من صفحة حسابي عشان يوصلك التأكيد.</p>}
        <div className="hero-cta"><Link to="/me" className="btn lamp lg">حجوزاتي</Link><button className="btn ghost lg" onClick={() => { setDone(null); setStart(null); }}>حجز تاني</button></div>
      </section>
    );
  }

  return (
    <section className="wrap book">
      <div className="book-head"><h1>احجز ميعاد</h1><p className="muted">اختار النوع واليوم، وبعدين الوقت من الفاضي.</p></div>

      <div className="book-grid">
        <div className="book-main">
          <div className="panel">
            <h3>الملعب</h3>
            {center?.photos?.[format] && <img className="pick-shot" src={photoUrl(format, center.photos[format])} alt={`ملعب ${FORMATS[format].name}`} />}
            <Pitch value={format} onSelect={(f) => setParam('format', f)} captions={captions} compact />
            <div className="seg">
              {['5', '7', '11'].map((f) => <button key={f} className={format === f ? 'on' : ''} onClick={() => setParam('format', f)}>{FORMATS[f].name}</button>)}
            </div>
          </div>

          <div className="panel">
            <h3>اليوم</h3>
            <div className="days">
              {days.map((d) => (
                <button key={d} className={`day ${d === date ? 'on' : ''}`} onClick={() => setParam('date', d)}>
                  <small>{d === today() ? 'النهارده' : d < today() ? 'الليلة' : DAYS[dowOf(d)]}</small><b>{fmtDayShort(d).split(' ')[0]}</b><small>{fmtDayShort(d).split(' ')[1]}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="panel">
            <h3>الوقت <span className="muted">{fmtDay(date)}</span></h3>
            {!avail ? <Spinner /> : !avail.is_open ? <p className="muted">المركز مقفول في اليوم ده. جرّب يوم تاني.</p> : (
              <>
                <Timeline avail={avail} start={validStart ? start : null} dur={effDur} />
                {starts.length === 0 ? <p className="muted">مفيش مواعيد فاضية في اليوم ده للنوع ده. جرّب يوم أو نوع تاني.</p> : (
                  <>
                    <p className="lbl">يبدأ الساعة</p>
                    <div className="chips">{starts.map((m) => <button key={m} className={`chip ${m === start ? 'on' : ''}`} onClick={() => setStart(m)}>{t12(m)}</button>)}</div>
                    {validStart && (
                      <>
                        <p className="lbl">المدة</p>
                        <div className="chips">{durs.map((d) => <button key={d} className={`chip ${d === effDur ? 'on' : ''}`} onClick={() => setDur(d)}>{durText(d)}</button>)}</div>
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        <aside className="summary">
          <h3>ملخص الحجز</h3>
          <dl>
            <dt>الملعب</dt><dd>{FORMATS[format].name} ({FORMATS[format].vs})</dd>
            <dt>اليوم</dt><dd>{fmtDay(date)}</dd>
            <dt>الوقت</dt><dd>{validStart ? `${t12(start)} - ${t12(start + effDur)}` : 'اختار وقت'}</dd>
            <dt>المدة</dt><dd>{validStart ? durText(effDur) : '-'}</dd>
          </dl>
          <div className="sum"><span>الإجمالي</span><b>{validStart ? money(total) : '-'}</b></div>
          {validStart && mustPay && <p className="dep-note">العربون المطلوب: <b>{money(dep)}</b></p>}
          {validStart && dep && !mustPay && (
            <div className="dep-choice" role="group" aria-label="العربون">
              <button type="button" className={`chip ${pay === true ? 'on' : ''}`} aria-pressed={pay === true} onClick={() => setPay(true)}>هدفع عربون {money(dep)}</button>
              <button type="button" className={`chip ${pay === false ? 'on' : ''}`} aria-pressed={pay === false} onClick={() => setPay(false)}>من غير عربون</button>
            </div>
          )}
          {validStart && dep && center.refund_policy && <p className="muted small policy">سياسة العربون: {center.refund_policy}</p>}
          <button className="btn lamp lg block" disabled={!validStart || busy || (user && mustChoose)} onClick={submit}>{busy ? 'ثواني...' : !user ? 'سجّل دخول وكمّل' : validStart && mustChoose ? 'اختار: بعربون ولا من غير' : 'ابعت الحجز'}</button>
          <p className="muted small">الحجز بيتثبّت لك {center?.hold_minutes || 15} دقيقة لحد ما {dep && (mustPay || pay) ? 'تحوّل العربون و' : ''}الإدارة تأكده.</p>
        </aside>
      </div>
    </section>
  );
}
