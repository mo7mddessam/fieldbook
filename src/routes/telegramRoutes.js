import crypto from 'crypto';
import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { User } from '../models/index.js';
import { handleUpdate, webhookSecret, setWebhook, getWebhookUrl, getBotUsername } from '../services/notifier.js';

const router = Router();

router.post('/webhook', async (req, res) => {
  const got = Buffer.from(String(req.get('x-telegram-bot-api-secret-token') || ''));
  const want = Buffer.from(webhookSecret());
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return res.status(401).json({ message: 'Forbidden' });
  try {
    await handleUpdate(req.body);
  } catch (err) {
    console.error('Telegram webhook:', err.message);
  }
  // بنرد 200 دايماً عشان تليجرام ميكررش نفس الرسالة
  res.json({ ok: true });
});

// حالة البوت للأدمن
router.get('/status', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    const [bot, url, me] = await Promise.all([getBotUsername(), getWebhookUrl().catch(() => null), User.findByPk(req.user.id)]);
    res.json({ bot, active: Boolean(url && url.endsWith('/telegram/webhook')), linked: Boolean(me?.telegram_chat_id) });
  } catch (err) { next(err); }
});

// تفعيل الـ webhook على عنوان السيرفر ده
router.post('/setup', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    const data = await setWebhook(`https://${req.get('host')}/telegram/webhook`);
    if (!data.ok) {
      console.error('setWebhook failed:', data.description);
      return res.status(502).json({ message: 'Telegram activation failed' });
    }
    res.json({ active: true });
  } catch (err) { next(err); }
});

export default router;
