import { api } from '../api.js';
import { toast } from '../components/ui.jsx';

// تأكيد/رفض حجز (للأدمن) وبعدها تحديث الشاشة
export async function decide(id, action, reload) {
  try {
    await api(`/bookings/${id}/${action}`, { method: 'PATCH' });
    toast(action === 'confirm' ? 'تم تأكيد الحجز' : 'تم رفض الحجز');
    reload?.();
  } catch (err) {
    toast(err.message, 'err');
    reload?.();
  }
}

export const holdsNow = (b, nowMs = Date.now()) => new Date(b.start_at) <= nowMs && new Date(b.end_at) > nowMs;
