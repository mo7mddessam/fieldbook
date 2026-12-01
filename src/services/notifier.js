import crypto from 'crypto';
import { Op } from 'sequelize';
import { User } from '../models/index.js';

const TOKEN = () => process.env.TELEGRAM_BOT_TOKEN;
const api = () => `https://api.telegram.org/bot${TOKEN()}`;

class TelegramError extends Error {
  constructor(data) {
    super(`Telegram ${data.error_code}: ${data.description}`);
    this.code = data.error_code;
  }
}

async function telegram(method, body) {
  const res = await fetch(`${api()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // الاستقبال المستمر بيستنى طويل، أما الإرسال فمينفعش يعطّل الرد
    signal: AbortSignal.timeout(method === 'getUpdates' ? 40000 : 8000),
  });
  return res.json();
}

let botUsername = null;
export async function getBotUsername() {
  if (botUsername) return botUsername;
  if (!TOKEN()) return null;
  try {
    const data = await telegram('getMe', {});
    botUsername = data.result?.username || null;
  } catch { /* ignore */ }
  return botUsername;
}

export async function sendToUser(user, text) {
  if (!user?.telegram_chat_id) {
    console.log(`[no telegram] ${user?.phone}: ${text}`);
    return;
  }
  try {
    const data = await telegram('sendMessage', { chat_id: user.telegram_chat_id, text });
    if (!data.ok) console.error('Telegram send failed:', data.description);
  } catch (err) {
    console.error('Telegram send failed:', err.message);
  }
}

export async function notifyAdmins(text) {
  const admins = await User.findAll({ where: { role: 'admin' } });
  for (const admin of admins) await sendToUser(admin, text);
}

// ===== استقبال /start TOKEN (التوكن بييجي من رابط الربط في الموقع) =====
let offset = 0;

async function pollOnce() {
  const data = await telegram('getUpdates', { offset, timeout: 25 });
  // لو الرد فيه خطأ (توكن غلط / نسخة تانية بتستقبل نفس البوت) لازم نرمي خطأ، وإلا اللوب بيلف بدون توقف
  if (!data.ok) throw new TelegramError(data);
  for (const update of data.result || []) {
    offset = update.update_id + 1;
    await handleUpdate(update);
  }
}

// رسالة واحدة من تليجرام (من الـ polling على جهازك أو من الـ webhook على Vercel)
export async function handleUpdate(update) {
  const msg = update?.message;
  if (!msg?.text?.startsWith('/start')) return;

  const token = msg.text.split(' ')[1];
  const user = token
    ? await User.findOne({ where: { telegram_link_token: token, telegram_link_expires: { [Op.gt]: new Date() } } })
    : null;

  if (!user) {
    await telegram('sendMessage', {
      chat_id: msg.chat.id,
      text: 'أهلاً بيك في Golden Club 👋\nلربط حسابك افتح الموقع ← حسابي ← ربط تليجرام.',
    });
    return;
  }
  user.telegram_chat_id = String(msg.chat.id);
  user.telegram_link_token = null;
  user.telegram_link_expires = null;
  await user.save();
  await telegram('sendMessage', { chat_id: msg.chat.id, text: `تم ربط حسابك يا ${user.name} ✅\nهتوصلك إشعارات الحجز هنا.` });
}

// السر اللي تليجرام بيبعته مع كل رسالة، متولّد من JWT_SECRET فمش محتاج متغير جديد
export const webhookSecret = () => crypto.createHmac('sha256', process.env.JWT_SECRET).update('telegram-webhook').digest('hex');

export async function setWebhook(url) {
  if (!TOKEN()) return { ok: false, description: 'no token' };
  return telegram('setWebhook', { url, secret_token: webhookSecret(), allowed_updates: ['message'] });
}

export async function getWebhookUrl() {
  if (!TOKEN()) return null;
  const data = await telegram('getWebhookInfo', {});
  return data.ok ? data.result.url || '' : null;
}

export function startTelegramPolling() {
  if (!TOKEN()) return console.log('Telegram disabled (no token)');
  (async function loop() {
    while (true) {
      try {
        await pollOnce();
      } catch (err) {
        if (err.code === 401) return console.error('Telegram: التوكن غلط، تم إيقاف استقبال الرسائل. صحّح TELEGRAM_BOT_TOKEN في .env');
        console.error('Polling error:', err.message);
        // 409 = نسخة تانية من السيرفر (أو webhook) شغالة على نفس البوت
        await new Promise((r) => setTimeout(r, err.code === 409 ? 15000 : 5000));
      }
    }
  })();
}
