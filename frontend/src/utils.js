const TZ = 'Africa/Cairo';
const NUM = 'ar-EG-u-nu-latn';

export const FORMATS = {
  5: { name: 'خماسي', vs: '5 ضد 5' },
  7: { name: 'سباعي', vs: '7 ضد 7' },
  11: { name: 'الملعب كامل', vs: '11 ضد 11' },
};
export const DAYS = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
export const STATUS = {
  pending: { label: 'مستني التأكيد', tone: 'amber' },
  confirmed: { label: 'مؤكد', tone: 'green' },
  rejected: { label: 'مرفوض', tone: 'red' },
  expired: { label: 'انتهى', tone: 'gray' },
  cancelled: { label: 'ملغي', tone: 'gray' },
};

// ---- تواريخ (كلها بتوقيت القاهرة) ----
const dtf = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function cairoParts(date = new Date()) {
  const p = Object.fromEntries(dtf.formatToParts(date).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}
export const today = () => cairoParts().date;
export const cairoDate = (iso) => cairoParts(new Date(iso)).date;
export const cairoMinutes = (iso) => cairoParts(new Date(iso)).minutes;

const utc = (d) => new Date(`${d}T12:00:00Z`);
export const addDays = (d, n) => new Date(utc(d).getTime() + n * 864e5).toISOString().slice(0, 10);
export const dowOf = (d) => utc(d).getUTCDay();
export const startOfWeek = (d) => addDays(d, -((dowOf(d) + 1) % 7)); // الأسبوع بيبدأ السبت

export const fmtDay = (d) => utc(d).toLocaleDateString(NUM, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export const fmtDayShort = (d) => utc(d).toLocaleDateString(NUM, { day: 'numeric', month: 'short', timeZone: 'UTC' });
export const fmtTimeISO = (iso) => new Date(iso).toLocaleTimeString(NUM, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
export const fmtDateISO = (iso) => fmtDay(cairoDate(iso));

// ---- دقايق <-> HH:mm ----
export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export function t12(hhmm) {
  const m = typeof hhmm === 'number' ? hhmm : toMin(hhmm);
  if (m === 1440) return '12 بالليل';
  const h = Math.floor(m / 60) % 24, mm = m % 60;
  const suffix = h >= 12 ? 'م' : 'ص';
  return `${h % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${suffix}`;
}
export const toISOLocal = (date, minutes) => (minutes >= 1440 ? `${addDays(date, 1)}T${fromMin(minutes - 1440)}:00` : `${date}T${fromMin(minutes)}:00`);
export const durText = (min) => (min % 60 === 0 ? `${min / 60} ساعة` : min < 60 ? `${min} دقيقة` : `${Math.floor(min / 60)} ساعة ونص`);

export const money = (n) => `${new Intl.NumberFormat(NUM, { maximumFractionDigits: 0 }).format(Number(n) || 0)} ج`;
export const num = (n) => new Intl.NumberFormat(NUM).format(n);
export const waLink = (phone) => `https://wa.me/20${String(phone).replace(/^0/, '')}`;

// نفس حساب الباك إند: مبلغ العربون لحجز معين
export function depositFor(deposit, total) {
  if (!['fixed', 'percent'].includes(deposit?.type)) return null;
  const raw = deposit.type === 'fixed' ? deposit.value : Math.ceil((total * deposit.value) / 100);
  const amount = Math.min(raw, total);
  return amount > 0 ? amount : null;
}
