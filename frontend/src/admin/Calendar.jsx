import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { Badge, Spinner, toast } from '../components/ui.jsx';
import { DAYS, FORMATS, addDays, cairoDate, cairoMinutes, dowOf, fmtDayShort, fmtTimeISO, money, startOfWeek, t12, today, waLink } from '../utils.js';
import { markDeposit, DepositState, PendingActions } from './shared.jsx';

const PX = 46; // ارتفاع الساعة

// يوم التقويم من 6 الصبح لـ 6 الصبح اللي بعده، عشان السهرة تفضل في يومها
const DAY_START = 360;

// الجزء اللي بيظهر من عنصر (حجز أو إغلاق) في يوم معين، بالدقايق
function segment(item, day) {
  const from = (iso) => Math.round((new Date(cairoDate(iso)) - new Date(day)) / 864e5) * 1440 + cairoMinutes(iso);
  const s = Math.max(from(item.start_at), DAY_START);
  const e = Math.min(from(item.end_at), DAY_START + 1440);
  return e > s ? [s, e] : null;
}

export default function Calendar() {
  const [week, setWeek] = useState(startOfWeek(today()));
  const [items, setItems] = useState(null);
  const [picked, setPicked] = useState(null);

  const load = useCallback(async () => {
    try {
      const [bookings, center] = await Promise.all([api(`/bookings?from=${week}&to=${addDays(week, 8)}`), api('/fields/center')]);
      const closures = (await Promise.all(center.fields.map((f) => api(`/fields/${f.id}/closures`).then((l) => l.map((c) => ({ ...c, kind: 'closure', format: f.type })))))).flat();
      setItems([...bookings.filter((b) => ['pending', 'confirmed'].includes(b.status)).map((b) => ({ ...b, kind: 'booking' })), ...closures]);
      setPicked(null);
    } catch (err) { toast(err.message, 'err'); }
  }, [week]);
  useEffect(() => { setItems(null); load(); }, [load]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const blocks = days.map((d) => (items || []).map((it) => ({ it, seg: segment(it, d) })).filter((x) => x.seg));
  const all = blocks.flat();
  const hs = Math.min(14, ...all.map((x) => Math.floor(x.seg[0] / 60)));
  const he = Math.max(24, ...all.map((x) => Math.ceil(x.seg[1] / 60)));
  const hours = Array.from({ length: he - hs }, (_, i) => hs + i);

  return (
    <>
      <header className="admin-head">
        <h1>التقويم الأسبوعي</h1>
        <div className="weeknav">
          <button className="btn ghost sm" onClick={() => setWeek(addDays(week, -7))}>الأسبوع اللي فات</button>
          <button className="btn ghost sm" onClick={() => setWeek(startOfWeek(today()))}>الأسبوع ده</button>
          <button className="btn ghost sm" onClick={() => setWeek(addDays(week, 7))}>الأسبوع الجاي</button>
        </div>
      </header>

      <div className="cal-legend"><span><i className="sw confirmed" />مؤكد</span><span><i className="sw pending" />مستني تأكيد</span><span><i className="sw closure" />إغلاق</span><span className="muted">كل يوم متقسم: الخماسي والسباعي. الحجز الكامل بيغطي الاتنين.</span></div>

      {!items ? <Spinner /> : (
        <div className="cal-scroll">
          <div className="cal" style={{ '--hours': hours.length, '--px': `${PX}px` }}>
            <div className="cal-hours"><div className="cal-corner" />{<div className="cal-hbody">{hours.map((h) => <span key={h} style={{ height: PX }}>{t12(h * 60)}</span>)}</div>}</div>
            {days.map((d, i) => (
              <div className={`cal-day ${d === today() ? 'now' : ''}`} key={d}>
                <div className="cal-dhead"><b>{DAYS[dowOf(d)]}</b><span>{fmtDayShort(d)}</span><div className="lanes-h"><i>7</i><i>5</i></div></div>
                <div className="cal-body">
                  {blocks[i].map(({ it, seg }, k) => {
                    const lane = it.format === '5' ? 0 : it.format === '7' ? 1 : -1;
                    return (
                      <button key={k} className={`blk ${it.kind === 'closure' ? 'closure' : it.status} ${picked === it ? 'sel' : ''}`}
                        style={{ top: ((seg[0] - hs * 60) / 60) * PX, height: Math.max(((seg[1] - seg[0]) / 60) * PX - 2, 16), insetInlineStart: lane === 0 ? '50%' : 0, width: lane === -1 ? '100%' : '50%' }}
                        onClick={() => setPicked(it)}>
                        <b>{it.kind === 'closure' ? 'إغلاق' : it.player_name}</b>
                        {it.format === '11' && <small>كامل</small>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {picked && (
        <section className="card picked">
          {picked.kind === 'closure' ? (
            <><h3>إغلاق {FORMATS[picked.format].name}</h3><p>{fmtTimeISO(picked.start_at)} - {fmtTimeISO(picked.end_at)} {picked.reason && `· ${picked.reason}`}</p></>
          ) : (
            <>
              <h3>{picked.player_name} <Badge status={picked.status} /></h3>
              <p>{FORMATS[picked.format].name} · {fmtTimeISO(picked.start_at)} - {fmtTimeISO(picked.end_at)} · {money(picked.total_price)} · <a className="phone" href={waLink(picked.player_phone)} target="_blank" rel="noreferrer">{picked.player_phone}</a></p>
              <p>العربون: <DepositState b={picked} /></p>
              {picked.status === 'pending' ? <div className="acts"><PendingActions b={picked} reload={load} /></div>
                : !picked.fixed_id && <div className="acts"><button className="btn ghost sm" onClick={() => markDeposit(picked, !picked.deposit_paid, load)}>{picked.deposit_paid ? 'شيل علامة الدفع' : 'علّم إنه دفع'}</button></div>}
            </>
          )}
        </section>
      )}
    </>
  );
}
