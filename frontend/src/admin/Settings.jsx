import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Field, Spinner, toast } from '../components/ui.jsx';
import { DAYS, FORMATS, fmtDateISO, fmtTimeISO, fromMin, t12, toMin } from '../utils.js';

const slots = (from, to) => { const l = []; for (let m = from; m <= to; m += 30) l.push(m); return l; };
const OPEN = slots(0, 23 * 60 + 30), CLOSE = slots(30, 1440 + 6 * 60); // القفل لحد 6 الصبح
// بعد نص الليل بيتحفظ 01:00 مش 25:00
const Time = ({ value, onChange, list }) => <select value={value} onChange={(e) => onChange(e.target.value)}>{list.map((m) => <option key={m} value={fromMin(m > 1440 ? m - 1440 : m)}>{t12(m)}{m > 1440 ? ' (بعد نص الليل)' : ''}</option>)}</select>;

export default function Settings() {
  const [center, setCenter] = useState(null);
  const [days, setDays] = useState(null);
  const [prices, setPrices] = useState({});
  const [p11, setP11] = useState({ custom: false, value: '' });
  const [hold, setHold] = useState('');
  const [dep, setDep] = useState(null);
  const [closures, setClosures] = useState([]);
  const [cl, setCl] = useState({ target: 'both', start: '', end: '', reason: '' });

  const load = useCallback(async () => {
    const c = await api('/fields/center');
    setCenter(c);
    setPrices(Object.fromEntries(c.fields.map((f) => [f.type, Math.round(f.price_per_hour)])));
    setP11({ custom: c.price_11_is_custom, value: c.price_11_is_custom ? c.price_11_per_hour : '' });
    setHold(c.hold_minutes);
    setDep({ ...c.deposit, value: c.deposit.value || '' });
    const sched = await api(`/fields/${c.fields[0].id}/schedule`);
    setDays(DAYS.map((_, i) => { const s = sched.find((x) => x.day_of_week === i); return { open: Boolean(s), from: s ? s.open_time.slice(0, 5) : '16:00', to: s ? s.close_time.slice(0, 5) : '24:00' }; }));
    const all = (await Promise.all(c.fields.map((f) => api(`/fields/${f.id}/closures`).then((l) => l.map((x) => ({ ...x, type: f.type })))))).flat();
    setClosures(all.filter((x) => new Date(x.end_at) > new Date()).sort((a, b) => new Date(a.start_at) - new Date(b.start_at)));
  }, []);
  useEffect(() => { load().catch((e) => toast(e.message, 'err')); }, [load]);

  const run = (fn, ok) => async () => { try { await fn(); toast(ok); await load(); } catch (e) { toast(e.message, 'err'); } };

  const saveSchedule = run(async () => {
    const body = { days: days.map((d, i) => d.open && { day_of_week: i, open_time: d.from, close_time: d.to }).filter(Boolean) };
    for (const f of center.fields) await api(`/fields/${f.id}/schedule`, { method: 'PUT', body });
  }, 'تم حفظ مواعيد الشغل');

  const savePrices = run(async () => {
    for (const f of center.fields) await api(`/fields/${f.id}`, { method: 'PATCH', body: { price_per_hour: Number(prices[f.type]) } });
    await api('/settings/price_11_per_hour', { method: 'PUT', body: { value: p11.custom ? Number(p11.value) : '' } });
  }, 'تم حفظ الأسعار');

  const saveHold = run(() => api('/settings/hold_minutes', { method: 'PUT', body: { value: Number(hold) } }), 'تم الحفظ');

  const saveDeposit = run(() => api('/settings/deposit', { method: 'PUT', body: { ...dep, value: Number(dep.value) || 0 } }), 'تم حفظ العربون');
  const setD = (k) => (e) => setDep({ ...dep, [k]: e.target.value });

  const addClosure = run(async () => {
    const targets = cl.target === 'both' ? center.fields : center.fields.filter((f) => f.type === cl.target);
    for (const f of targets) await api(`/fields/${f.id}/closures`, { method: 'POST', body: { start_at: cl.start, end_at: cl.end, reason: cl.reason } });
    setCl({ ...cl, start: '', end: '', reason: '' });
  }, 'تم إضافة الإغلاق');

  const delClosure = (c) => run(() => api(`/fields/${center.fields.find((f) => f.type === c.type).id}/closures/${c.id}`, { method: 'DELETE' }), 'تم حذف الإغلاق')();

  if (!center || !days || !dep) return <Spinner />;
  const upd = (i, patch) => setDays(days.map((d, k) => (k === i ? { ...d, ...patch } : d)));
  const sum = Number(prices[5] || 0) + Number(prices[7] || 0);

  return (
    <>
      <header className="admin-head"><h1>الإعدادات</h1></header>

      <section className="card">
        <h3>مواعيد الشغل</h3>
        <p className="muted small">بتتطبق على الخماسي والسباعي مع بعض. اقفل اليوم لو المركز مقفول فيه.</p>
        <div className="sched">
          {days.map((d, i) => (
            <div className="sched-row" key={i}>
              <label className="sw-toggle"><input type="checkbox" checked={d.open} onChange={(e) => upd(i, { open: e.target.checked })} /><span>{DAYS[i]}</span></label>
              {d.open ? <><Time value={d.from} onChange={(v) => upd(i, { from: v })} list={OPEN} /><em>لحد</em><Time value={d.to} onChange={(v) => upd(i, { to: v })} list={CLOSE} /></> : <span className="muted">مقفول</span>}
            </div>
          ))}
        </div>
        <div className="acts"><button className="btn lamp" onClick={saveSchedule}>حفظ المواعيد</button><button className="btn ghost" onClick={() => setDays(days.map((d) => ({ ...d, open: true, from: days[0].from, to: days[0].to })))}>طبّق مواعيد السبت على كل الأيام</button></div>
      </section>

      <div className="grid-2">
        <section className="card">
          <h3>الأسعار (في الساعة)</h3>
          <Field label={`${FORMATS[5].name} (ج)`}><input type="number" min="0" value={prices[5] ?? ''} onChange={(e) => setPrices({ ...prices, 5: e.target.value })} /></Field>
          <Field label={`${FORMATS[7].name} (ج)`}><input type="number" min="0" value={prices[7] ?? ''} onChange={(e) => setPrices({ ...prices, 7: e.target.value })} /></Field>
          <label className="sw-toggle"><input type="checkbox" checked={p11.custom} onChange={(e) => setP11({ ...p11, custom: e.target.checked })} /><span>سعر خاص للملعب كامل</span></label>
          {p11.custom ? <Field label="سعر الملعب كامل (ج)"><input type="number" min="0" value={p11.value} onChange={(e) => setP11({ ...p11, value: e.target.value })} /></Field> : <p className="muted small">من غير سعر خاص، الملعب كامل بيتحسب مجموع الاتنين: {sum} ج.</p>}
          <div className="acts"><button className="btn lamp" onClick={savePrices}>حفظ الأسعار</button></div>
        </section>

        <section className="card">
          <h3>مدة تثبيت الحجز</h3>
          <p className="muted small">لو الحجز فضل مستني ومحدش أكده خلال المدة دي، بيتلغي لوحده والميعاد يتفتح تاني.</p>
          <Field label="بالدقايق"><input type="number" min="1" value={hold} onChange={(e) => setHold(e.target.value)} /></Field>
          <div className="acts"><button className="btn lamp" onClick={saveHold}>حفظ</button></div>
        </section>
      </div>

      <section className="card">
        <h3>العربون</h3>
        <p className="muted small">اللاعب بيحوّل على الأرقام دي ويبعتلك واتساب، وإنت تتأكد إن الفلوس وصلت وتدوس "العربون وصل". المواعيد الثابتة معفية. خلي مدة تثبيت الحجز كفاية (مثلاً 60 دقيقة).</p>
        <div className="cl-form">
          <Field label="نظام العربون"><select value={dep.type} onChange={setD('type')}><option value="off">من غير عربون</option><option value="fixed">مبلغ ثابت</option><option value="percent">نسبة من سعر الحجز</option></select></Field>
          {dep.type !== 'off' && (
            <>
              <Field label="على اللاعب"><select value={dep.required ? 'yes' : 'no'} onChange={(e) => setDep({ ...dep, required: e.target.value === 'yes' })}><option value="no">اختياري (يختار يدفع أو لأ)</option><option value="yes">إجباري على كل حجز</option></select></Field>
              <Field label={dep.type === 'percent' ? 'النسبة (%)' : 'المبلغ (ج)'}><input type="number" min="1" max={dep.type === 'percent' ? 100 : undefined} value={dep.value} onChange={setD('value')} /></Field>
              <Field label="رقم فودافون كاش"><input dir="ltr" inputMode="tel" value={dep.vodafone_cash} onChange={setD('vodafone_cash')} placeholder="010xxxxxxxx" /></Field>
              <Field label="InstaPay (رقم أو عنوان)"><input dir="ltr" value={dep.instapay} onChange={setD('instapay')} placeholder="name@instapay" /></Field>
              <Field label="واتساب صاحب الملعب"><input dir="ltr" inputMode="tel" value={dep.whatsapp} onChange={setD('whatsapp')} placeholder="010xxxxxxxx" /></Field>
            </>
          )}
        </div>
        <div className="acts"><button className="btn lamp" onClick={saveDeposit}>حفظ العربون</button></div>
      </section>

      <section className="card">
        <h3>الإغلاقات (صيانة أو مناسبة)</h3>
        <div className="cl-form">
          <Field label="الملعب"><select value={cl.target} onChange={(e) => setCl({ ...cl, target: e.target.value })}><option value="both">الاتنين</option><option value="5">الخماسي</option><option value="7">السباعي</option></select></Field>
          <Field label="من"><input type="datetime-local" value={cl.start} onChange={(e) => setCl({ ...cl, start: e.target.value })} /></Field>
          <Field label="إلى"><input type="datetime-local" value={cl.end} onChange={(e) => setCl({ ...cl, end: e.target.value })} /></Field>
          <Field label="السبب"><input value={cl.reason} onChange={(e) => setCl({ ...cl, reason: e.target.value })} placeholder="صيانة" /></Field>
          <button className="btn lamp" disabled={!cl.start || !cl.end} onClick={addClosure}>إضافة إغلاق</button>
        </div>
        {closures.length === 0 ? <p className="muted">مفيش إغلاقات جاية.</p> : (
          <ul className="queue">
            {closures.map((c) => (
              <li key={`${c.type}-${c.id}`}>
                <div><b>{FORMATS[c.type].name}</b><span className="muted">{fmtDateISO(c.start_at)} {fmtTimeISO(c.start_at)} → {fmtDateISO(c.end_at)} {fmtTimeISO(c.end_at)}{c.reason && ` · ${c.reason}`}</span></div>
                <button className="btn ghost sm" onClick={() => delClosure(c)}>حذف</button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
