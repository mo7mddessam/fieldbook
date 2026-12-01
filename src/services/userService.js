import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import sequelize from '../config/db.js';
import { User } from '../models/index.js';
import { sendToUser, getBotUsername } from './notifier.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function registerUser({ name, phone, password }) {
  const exists = await User.findOne({ where: { phone } });
  if (exists) throw httpError(409, 'Phone already used');

  const password_hash = await bcrypt.hash(password, 10);

  const user = await User.create({ name, phone, password_hash, role: 'player' });

  return { id: user.id, name: user.name, phone: user.phone, role: user.role };
}

// بعد 5 محاولات غلط الحساب بيتقفل ربع ساعة
const MAX_LOGINS = 5;
const LOCK_MINUTES = 15;
const locked = () => httpError(429, 'Too many failed logins, try again in 15 minutes');

export async function loginUser({ phone, password }) {
  const wrong = () => httpError(401, 'Invalid phone or password');

  const user = await User.findOne({ where: { phone } });
  if (!user) throw wrong();

  if (user.locked_until) {
    if (user.locked_until > new Date()) throw locked();
    await user.update({ failed_logins: 0, locked_until: null });
  }

  // بنعدّ المحاولة قبل ما نقارن، عشان الطلبات اللي جاية مع بعض متعديش الحد
  const [[row]] = await sequelize.query(
    'UPDATE users SET failed_logins = failed_logins + 1 WHERE id = :id RETURNING failed_logins',
    { replacements: { id: user.id } }
  );
  const ok = row.failed_logins <= MAX_LOGINS && (await bcrypt.compare(password, user.password_hash));

  if (!ok) {
    if (row.failed_logins < MAX_LOGINS) throw wrong();
    await User.update({ locked_until: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) }, { where: { id: user.id, locked_until: null } });
    throw locked();
  }

  await User.update({ failed_logins: 0, locked_until: null }, { where: { id: user.id } });
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  return { token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } };
}

export async function getUserById(id) {
  const user = await User.findByPk(id);
  if (!user) throw httpError(404, 'User not found');
  return { id: user.id, name: user.name, phone: user.phone, role: user.role, telegram_linked: Boolean(user.telegram_chat_id) };
}

export async function updateUser(id, { name, password, current_password }) {
  const user = await User.findByPk(id);
  if (!user) throw httpError(404, 'User not found');

  if (name) user.name = name;
  if (password) {
    // تغيير الباسورد لازم معاه الباسورد الحالي
    if (!(await bcrypt.compare(current_password, user.password_hash))) throw httpError(400, 'Current password is wrong');
    user.password_hash = await bcrypt.hash(password, 10);
  }

  await user.save();
  return { id: user.id, name: user.name, phone: user.phone, role: user.role };
}

// ===== نسيت الباسورد (OTP على تليجرام) =====
const OTP_MINUTES = 10;
const OTP_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

export async function forgotPassword(phone) {
  const user = await User.findOne({ where: { phone } });
  // نفس الرد دايماً عشان محدش يعرف مين مسجّل
  if (!user) return;

  // نمنع الإرسال المتكرر (كل دقيقة مرة)
  if (user.reset_code_expires) {
    const sentAt = user.reset_code_expires.getTime() - OTP_MINUTES * 60 * 1000;
    if (Date.now() - sentAt < OTP_COOLDOWN_MS) return;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  user.reset_code_hash = await bcrypt.hash(code, 10);
  user.reset_code_expires = new Date(Date.now() + OTP_MINUTES * 60 * 1000);
  user.reset_attempts = 0;
  await user.save();

  await sendToUser(user, `🔐 كود استرجاع الباسورد: ${code}\nصالح لمدة ${OTP_MINUTES} دقايق. لو إنت مطلبتوش تجاهل الرسالة.`);
}

export async function resetPassword({ phone, code, new_password }) {
  const bad = () => httpError(400, 'Invalid or expired code');

  const user = await User.findOne({ where: { phone } });
  if (!user || !user.reset_code_hash || user.reset_code_expires < new Date()) throw bad();
  if (user.reset_attempts >= MAX_ATTEMPTS) throw httpError(429, 'Too many attempts, request a new code');

  if (!(await bcrypt.compare(code, user.reset_code_hash))) {
    user.reset_attempts += 1;
    await user.save();
    throw bad();
  }

  user.password_hash = await bcrypt.hash(new_password, 10);
  user.reset_code_hash = null;
  user.reset_code_expires = null;
  user.reset_attempts = 0;
  user.failed_logins = 0;
  user.locked_until = null;
  await user.save();
}

// ===== ربط تليجرام: رابط بتوكن مؤقت لصاحب الحساب بس =====
export async function createTelegramLink(userId) {
  const username = await getBotUsername();
  if (!username) throw httpError(503, 'Telegram is not configured');

  const user = await User.findByPk(userId);
  user.telegram_link_token = crypto.randomBytes(16).toString('hex');
  user.telegram_link_expires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();
  return { url: `https://t.me/${username}?start=${user.telegram_link_token}` };
}
