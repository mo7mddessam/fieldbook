import { api } from '../api.js';
import { toast } from '../components/ui.jsx';
import { money } from '../utils.js';

// تأكيد/رفض/ترجيع حجز (للأدمن) وبعدها تحديث الشاشة
const DONE = { confirm: 'تم تأكيد الحجز', reject: 'تم رفض الحجز', restore: 'الحجز رجع وبقى مؤكد' };
export async function decide(id, action, reload) {
  try {
    await api(`/bookings/${id}/${action}`, { method: 'PATCH' });
    toast(DONE[action]);
    reload?.();
  } catch (err) {
    toast(err.message, 'err');
    reload?.();
  }
}

// علامة "العربون وصل" (ولو الحجز لسه مستني بيتأكد معاها)
export async function markDeposit(b, paid, reload) {
  const question = paid
    ? `اتأكدت إن العربون وصل من ${b.player_name}؟${b.status === 'pending' ? ' الحجز هيتأكد على طول.' : ''}`
    : `تشيل علامة الدفع من حجز ${b.player_name}؟`;
  if (!window.confirm(question)) return;
  try {
    const r = await api(`/bookings/${b.id}/deposit`, { method: 'PATCH', body: { paid } });
    if (!paid) toast('اتشالت علامة الدفع');
    else if (r.status === 'expired') toast('اتعلّم إنه دفع، بس مهلة الحجز خلصت، دوس رجّع الحجز', 'err');
    else toast(b.status === 'pending' ? 'العربون اتسجل والحجز اتأكد' : 'العربون اتسجل');
  } catch (err) {
    toast(err.message, 'err');
  }
  reload?.();
}

// تأكيد حجز: لو عليه عربون لسه موصلش بنسأل الأول
export function confirmBooking(b, reload) {
  if (b.deposit_amount && !b.deposit_paid && !window.confirm('العربون لسه متعلّمش إنه وصل. تأكد الحجز برضو من غيره؟')) return;
  decide(b.id, 'confirm', reload);
}

// حالة العربون زي ما بتظهر في الداشبورد (الميعاد الثابت معفي)
export function DepositState({ b }) {
  if (b.fixed_id) return <span className="muted small">ثابت</span>;
  if (b.deposit_paid) return <span className="badge green">دفع ✓{b.deposit_amount ? ` ${money(b.deposit_amount)}` : ''}</span>;
  if (b.deposit_amount) return <span className="badge amber">مدفعش {money(b.deposit_amount)}</span>;
  return <span className="badge gray">من غير عربون</span>;
}

export function PendingActions({ b, reload }) {
  return (
    <>
      {b.deposit_amount && !b.deposit_paid && <button className="btn lamp sm" onClick={() => markDeposit(b, true, reload)}>العربون وصل، أكد</button>}
      <button className={`btn sm ${b.deposit_amount && !b.deposit_paid ? 'ghost' : 'lamp'}`} onClick={() => confirmBooking(b, reload)}>تأكيد</button>
      <button className="btn ghost sm" onClick={() => decide(b.id, 'reject', reload)}>رفض</button>
    </>
  );
}

export const holdsNow = (b, nowMs = Date.now()) => new Date(b.start_at) <= nowMs && new Date(b.end_at) > nowMs;
