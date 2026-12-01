import { Countdown, toast } from './ui.jsx';
import { FORMATS, fmtDateISO, fmtTimeISO, money, waLink } from '../utils.js';

function CopyRow({ label, value }) {
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast('اتنسخ'); } catch { toast('انسخ الرقم بإيدك', 'err'); }
  };
  return (
    <div className="dep-row">
      <div><small>{label}</small><b><bdi>{value}</bdi></b></div>
      <button type="button" className="btn ghost sm" onClick={copy}>نسخ</button>
    </div>
  );
}

// تعليمات دفع العربون لحجز مستني التأكيد
export default function Deposit({ booking, deposit, policy, name }) {
  if (booking.status !== 'pending' || !booking.deposit_amount || booking.deposit_paid || !deposit?.whatsapp) return null;
  const message = [
    `حوّلت عربون ${booking.deposit_amount} ج لحجز رقم ${booking.id}`,
    `${FORMATS[booking.format]?.name} يوم ${fmtDateISO(booking.start_at)} من ${fmtTimeISO(booking.start_at)} لـ ${fmtTimeISO(booking.end_at)}`,
    `الاسم: ${name}`,
    'حوّلت من رقم: ',
  ].join('\n');

  return (
    <div className="dep">
      <p className="dep-title">حوّل العربون <b>{money(booking.deposit_amount)}</b> عشان حجزك يتأكد</p>
      <p className="muted small">قدامك <Countdown to={booking.expires_at} /> قبل ما الحجز يتلغي لوحده.</p>
      {deposit.vodafone_cash && <CopyRow label="فودافون كاش" value={deposit.vodafone_cash} />}
      {deposit.instapay && <CopyRow label="InstaPay" value={deposit.instapay} />}
      <CopyRow label="رقم صاحب الملعب" value={deposit.whatsapp} />
      {policy && <p className="muted small policy">سياسة العربون: {policy}</p>}
      <a className="btn lamp block" href={`${waLink(deposit.whatsapp)}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">حوّلت العربون، ابعت واتساب</a>
    </div>
  );
}
