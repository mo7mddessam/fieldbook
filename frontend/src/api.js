export const BASE = import.meta.env.VITE_API_URL || '/api';
export const photoUrl = (type, version) => `${BASE}/photos/${type}/image?v=${version}`;
const KEY = 'dababa_token';

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (t) => (t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY));

// رسائل الباك إند (إنجليزي) بتتحول لعربي هنا
const EXACT = {
  'Invalid phone or password': 'رقم الموبايل أو الباسورد غلط',
  'Phone already used': 'الرقم ده مسجّل قبل كده، جرّب تسجّل دخول',
  'This time slot is already booked': 'الميعاد ده اتحجز لتوّه، اختار وقت تاني',
  'Field is closed on this day': 'المركز مقفول في اليوم ده',
  'Time is outside working hours': 'الوقت ده خارج مواعيد الشغل',
  'Field is closed at this time': 'المركز مقفول في الوقت ده (صيانة أو إغلاق)',
  'Cannot book in the past': 'مينفعش تحجز في وقت عدّى',
  'Cannot restore a booking that already ended': 'مينفعش ترجّع حجز ميعاده عدّى',
  'Booking must be within a single day': 'الحجز لازم يكون في يوم واحد',
  'This format is not available right now': 'النوع ده مش متاح دلوقتي',
  'Invalid or expired code': 'الكود غلط أو انتهت صلاحيته',
  'Too many attempts, request a new code': 'محاولات كتير، اطلب كود جديد',
  'Authorization token is required': 'سجّل دخول الأول',
  'Token is required': 'سجّل دخول الأول',
  'Invalid or expired token': 'الجلسة انتهت، سجّل دخول تاني',
  'Cannot cancel a booking that already started': 'مينفعش تلغي حجز بدأ فعلاً',
  'Telegram is not configured': 'ربط تليجرام مش متفعّل لسه',
  'Another fixed booking uses this time': 'فيه ميعاد ثابت تاني في نفس الوقت',
  'Fixed bookings are managed by the admin': 'الميعاد الثابت بيتعدّل من الإدارة',
  'Cannot book more than 30 days ahead': 'مينفعش تحجز لأكتر من 30 يوم لقدّام',
  'Fixed booking not found': 'الميعاد الثابت مش موجود',
  'This day is not part of the fixed booking': 'اليوم ده مش متاح في الميعاد الثابت',
  'Current password is required': 'اكتب الباسورد الحالي',
  'Current password is wrong': 'الباسورد الحالي غلط',
  'Forbidden': 'مش مسموحلك بالعملية دي',
  'You already have a pending booking': 'عندك حجز مستني التأكيد. استنى تأكيده أو الغيه من حجوزاتي الأول',
  'Too many expired bookings, try again later': 'حجوزات كتير انتهت من غير تأكيد، جرّب بعد 24 ساعة أو كلّم الإدارة',
  'Too many failed logins, try again in 15 minutes': 'محاولات غلط كتير، جرّب تاني بعد ربع ساعة',
  'Booking time already ended': 'الميعاد ده خلص، اختار وقت تاني',
  'Image is not valid': 'الصورة مش صالحة، ارفع JPG أو PNG',
  'Image is too large': 'الصورة كبيرة أوي',
  'Telegram activation failed': 'تفعيل تليجرام فشل، اتأكد من توكن البوت في Vercel',
  'Refund policy is longer than 250 characters': 'سياسة الاسترجاع أطول من 250 حرف',
  'Limit must be a whole number': 'الحد لازم يكون رقم صحيح',
  'Limit must be 0 or more': 'الحد لازم يكون 0 أو أكتر',
  'Limit is too large': 'الحد كبير أوي',
  'Fixed bookings have no deposit': 'الميعاد الثابت ملوش عربون',
  'Deposit value is required': 'اكتب قيمة العربون',
  'Deposit percent must be 100 or less': 'النسبة لازم تكون 100 أو أقل',
  'Add a Vodafone Cash or InstaPay number': 'اكتب رقم فودافون كاش أو InstaPay',
  'Owner WhatsApp number is required': 'اكتب رقم واتساب صاحب الملعب',
  'Deposit must be a whole number': 'العربون لازم يكون رقم صحيح',
};
const PATTERNS = [
  [/Phone number is not valid/i, 'رقم الموبايل غير صحيح، اكتبه زي 01012345678'],
  [/Password must be at least/i, 'الباسورد لازم يكون 6 حروف على الأقل'],
  [/Password is longer/i, 'الباسورد طويل أوي'],
  [/Name must be at least/i, 'الاسم لازم يكون حرفين على الأقل'],
  [/Code must be 6 digits/i, 'الكود 6 أرقام'],
  [/Cannot (confirm|reject|cancel|restore) a/i, 'الحجز ده حالته اتغيرت، حدّث الصفحة'],
  [/Booking not found/i, 'الحجز مش موجود'],
  [/closed/i, 'المركز مقفول في الوقت ده'],
];
export function arabicError(message) {
  if (!message) return 'حصل خطأ، حاول تاني';
  if (EXACT[message]) return EXACT[message];
  for (const [re, ar] of PATTERNS) if (re.test(message)) return ar;
  return /[\u0600-\u06FF]/.test(message) ? message : 'حصل خطأ، حاول تاني';
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw Object.assign(new Error('مفيش اتصال بالسيرفر، اتأكد إنه شغال'), { status: 0 });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(arabicError(data.message)), { status: res.status });
  return data;
}
