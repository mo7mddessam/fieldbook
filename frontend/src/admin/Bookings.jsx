import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, Empty, Spinner, toast } from '../components/ui.jsx';
import { FORMATS, STATUS, addDays, durText, fmtDateISO, fmtTimeISO, money, waLink } from '../utils.js';
import { decide, markDeposit, DepositState, PendingActions } from './shared.jsx';
import ManualBooking from './ManualBooking.jsx';

export default function Bookings() {
  const [f, setF] = useState({ status: '', format: '', from: '', to: '' });
  const [list, setList] = useState(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (f.status) q.set('status', f.status);
    if (f.format) q.set('format', f.format);
    if (f.from) q.set('from', f.from);
    if (f.to) q.set('to', addDays(f.to, 1));
    try { setList(await api(`/bookings?${q}`)); } catch (err) { toast(err.message, 'err'); }
  }, [f]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const restore = (b) => {
    if (window.confirm(`ترجّع حجز ${b.player_name} يوم ${fmtDateISO(b.start_at)} الساعة ${fmtTimeISO(b.start_at)}؟`)) decide(b.id, 'restore', load);
  };

  const remove = async (b) => {
    if (!window.confirm(`تحذف حجز ${b.player_name} يوم ${fmtDateISO(b.start_at)} نهائياً؟ مفيش رجوع.`)) return;
    try {
      await api(`/bookings/${b.id}`, { method: 'DELETE' });
      toast('اتحذف');
      load();
    } catch (err) { toast(err.message, 'err'); }
  };

  const removeMany = async (scope) => {
    const text = scope === 'all'
      ? 'هتمسح كل الحجوزات نهائياً، ومعاها الإيراد والإحصائيات. متأكد؟'
      : 'هتمسح كل الحجوزات الملغية والمنتهية والمرفوضة نهائياً. متأكد؟';
    if (!window.confirm(text)) return;
    try {
      const { deleted } = await api(`/bookings?scope=${scope}`, { method: 'DELETE' });
      toast(`اتمسح ${deleted} حجز`);
      load();
    } catch (err) { toast(err.message, 'err'); }
  };

  return (
    <>
      <header className="admin-head"><h1>الحجوزات</h1><span className="muted">{list ? `${list.length} حجز` : ''}</span><button className={`btn sm ${adding ? 'ghost' : 'lamp'}`} onClick={() => setAdding(!adding)}>{adding ? 'قفل' : '+ حجز جديد'}</button><button className="btn ghost sm" onClick={() => removeMany('inactive')}>امسح الملغي والمنتهي</button><button className="btn ghost sm" onClick={() => removeMany('all')}>امسح الكل</button></header>
      {adding && <ManualBooking onDone={() => { setAdding(false); load(); }} />}
      <div className="filters">
        <select value={f.status} onChange={set('status')}><option value="">كل الحالات</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select value={f.format} onChange={set('format')}><option value="">كل الملاعب</option>{['5', '7', '11'].map((k) => <option key={k} value={k}>{FORMATS[k].name}</option>)}</select>
        <label>من<input type="date" value={f.from} onChange={set('from')} /></label>
        <label>إلى<input type="date" value={f.to} onChange={set('to')} /></label>
        {(f.status || f.format || f.from || f.to) && <button className="btn ghost sm" onClick={() => setF({ status: '', format: '', from: '', to: '' })}>مسح الفلاتر</button>}
      </div>

      {!list ? <Spinner /> : list.length === 0 ? <Empty title="مفيش حجوزات بالفلاتر دي" /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>#</th><th>اللاعب</th><th>الملعب</th><th>الموعد</th><th>الإجمالي</th><th>العربون</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td className="mono">{b.id}</td>
                  <td><b>{b.player_name}</b>{b.fixed_id && <span className="sub">ميعاد ثابت</span>}{b.manual && <span className="sub">حجز يدوي</span>}<a className="phone" href={waLink(b.player_phone)} target="_blank" rel="noreferrer">{b.player_phone}</a></td>
                  <td>{FORMATS[b.format]?.name}</td>
                  <td>{fmtDateISO(b.start_at)}<span className="sub">{fmtTimeISO(b.start_at)} - {fmtTimeISO(b.end_at)} ({durText((new Date(b.end_at) - new Date(b.start_at)) / 60000)})</span></td>
                  <td>{money(b.total_price)}</td>
                  <td><DepositState b={b} /></td>
                  <td><Badge status={b.status} /></td>
                  <td className="acts">
                    {b.status === 'pending' && <PendingActions b={b} reload={load} />}
                    {b.status !== 'pending' && b.status !== 'rejected' && !b.fixed_id && <button className="btn ghost sm" onClick={() => markDeposit(b, !b.deposit_paid, load)}>{b.deposit_paid ? 'شيل علامة الدفع' : 'علّم إنه دفع'}</button>}
                    {['cancelled', 'expired'].includes(b.status) && new Date(b.end_at) > new Date() && <button className="btn lamp sm" onClick={() => restore(b)}>رجّع الحجز</button>}
                    {(!b.fixed_id || ['cancelled', 'expired', 'rejected'].includes(b.status)) && <button className="btn ghost sm" onClick={() => remove(b)}>احذف</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
