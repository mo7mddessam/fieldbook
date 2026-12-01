import crypto from 'crypto';
import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { User } from '../models/index.js';
import {
  handleUpdate,
  webhookSecret,
  setWebhook,
  getWebhookUrl,
  getBotUsername,
} from '../services/notifier.js';

const router = Router();

router.post('/webhook', async (req, res) => {
  const receivedSecret = Buffer.from(
    String(req.get('x-telegram-bot-api-secret-token') || '')
  );
  const expectedSecret = Buffer.from(webhookSecret());

  const sameLength = receivedSecret.length === expectedSecret.length;
  if (!sameLength || !crypto.timingSafeEqual(receivedSecret, expectedSecret)) {
    return res.status(401).json({ message: 'Forbidden' });
  }

  try {
    await handleUpdate(req.body);
  } catch (err) {
    console.error('Telegram webhook error:', err.message);
  }

  res.json({ ok: true });
});

router.get('/status', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    const bot = await getBotUsername();

    let webhookUrl = null;
    try {
      webhookUrl = await getWebhookUrl();
    } catch (err) {
      webhookUrl = null;
    }

    const user = await User.findByPk(req.user.id);

    const active = Boolean(webhookUrl && webhookUrl.endsWith('/telegram/webhook'));
    const linked = Boolean(user && user.telegram_chat_id);

    res.json({ bot, active, linked });
  } catch (err) {
    next(err);
  }
});

router.post('/setup', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    const webhookUrl = `https://${req.get('host')}/telegram/webhook`;
    const data = await setWebhook(webhookUrl);

    if (!data.ok) {
      console.error('setWebhook failed:', data.description);
      return res.status(502).json({ message: 'Telegram activation failed' });
    }

    res.json({ active: true });
  } catch (err) {
    next(err);
  }
});

export default router;
