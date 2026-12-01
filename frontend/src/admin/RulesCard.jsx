import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Field, toast } from '../components/ui.jsx';

export default function RulesCard() {
  const [f, setF] = useState(null);
  useEffect(() => { api('/settings/rules').then(setF).catch((e) => toast(e.message, 'err')); }, []);
  if (!f) return null;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const save = async () => {
    try {
      setF(await api('/settings/rules', { method: 'PUT', body: { max_pending: Number(f.max_pending), max_expired: Number(f.max_expired), refund_policy: f.refund_policy } }));
      toast('تم حفظ قواعد الحجز');
    } catch (err) { toast(err.message, 'err'); }
  };

  return (
    <section className="card">
      <h3>قواعد الحجز</h3>
      <div className="cl-form">
        <Field label="حجوزات معلّقة لكل لاعب" hint="0 = من غير حد"><input type="number" min="0" max="50" value={f.max_pending} onChange={set('max_pending')} /></Field>
        <Field label="يتمنع بعد كام حجز منتهي في 24 ساعة" hint="0 = من غير منع"><input type="number" min="0" max="50" value={f.max_expired} onChange={set('max_expired')} /></Field>
      </div>
      <Field label="سياسة استرجاع العربون" hint="بتظهر للاعب مع العربون. سيبها فاضية لو مش عايزها"><textarea rows="2" maxLength="250" value={f.refund_policy} onChange={set('refund_policy')} placeholder="مثال: العربون مبيترجعش لو لغيت قبل الميعاد بأقل من 6 ساعات" /></Field>
      <div className="acts"><button className="btn lamp" onClick={save}>حفظ القواعد</button></div>
    </section>
  );
}
