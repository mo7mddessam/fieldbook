import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, Empty, Spinner, toast } from '../components/ui.jsx';
import { FORMATS, STATUS, addDays, durText, fmtDateISO, fmtTimeISO, money, waLink } from '../utils.js';
import { decide } from './shared.jsx';

export default function Bookings() {
  const [f, setF] = useState({ status: '', format: '', from: '', to: '' });
  const [list, setList] = useState(null);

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

  return (
    <>
      <header className="admin-head"><h1>الحجوزات</h1><span className="muted">{list ? `${list.length} حجز` : ''}</span></header>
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
            <thead><tr><th>#</th><th>اللاعب</th><th>الملعب</th><th>الموعد</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td className="mono">{b.id}</td>
                  <td><b>{b.player_name}</b>{b.fixed_id && <span className="sub">ميعاد ثابت</span>}<a className="phone" href={waLink(b.player_phone)} target="_blank" rel="noreferrer">{b.player_phone}</a></td>
                  <td>{FORMATS[b.format]?.name}</td>
                  <td>{fmtDateISO(b.start_at)}<span className="sub">{fmtTimeISO(b.start_at)} - {fmtTimeISO(b.end_at)} ({durText((new Date(b.end_at) - new Date(b.start_at)) / 60000)})</span></td>
                  <td>{money(b.total_price)}</td>
                  <td><Badge status={b.status} /></td>
                  <td className="acts">
                    {b.status === 'pending' && <><button className="btn lamp sm" onClick={() => decide(b.id, 'confirm', load)}>تأكيد</button><button className="btn ghost sm" onClick={() => decide(b.id, 'reject', load)}>رفض</button></>}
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
