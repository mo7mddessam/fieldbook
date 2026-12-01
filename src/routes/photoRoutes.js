import express, { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { FieldPhoto } from '../models/index.js';

const router = Router();
const TYPES = ['5', '7', '11'];
const MAX_CHARS = 700000; // حوالي نص ميجا (الفرونت بيصغّر الصورة قبل الرفع)
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;

// نتأكد إن المحتوى صورة فعلاً مش مجرد اسم نوع
const looksLike = (mime, b) =>
  (mime === 'image/jpeg' && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
  (mime === 'image/png' && b.subarray(0, 4).toString('hex') === '89504e47') ||
  (mime === 'image/webp' && b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP');

router.param('type', (req, res, next, type) => (TYPES.includes(type) ? next() : res.status(404).json({ message: 'Photo not found' })));

router.get('/:type/image', async (req, res, next) => {
  try {
    const row = await FieldPhoto.findByPk(req.params.type);
    const match = row && DATA_URL.exec(row.image);
    if (!match) return res.status(404).json({ message: 'Photo not found' });
    // الرابط فيه رقم نسخة بيتغير مع كل رفع، فالمتصفح يقدر يحتفظ بالصورة
    res.set({ 'Content-Type': match[1], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
    res.send(Buffer.from(match[2], 'base64'));
  } catch (err) { next(err); }
});

// الحد الأكبر ده للأدمن بس، فبنتأكد منه قبل ما نقرأ الجسم
router.put('/:type', authMiddleware, authorizeAdmin, express.json({ limit: '1mb' }), async (req, res, next) => {
  try {
    const image = String(req.body?.image || '');
    if (image.length > MAX_CHARS) return res.status(413).json({ message: 'Image is too large' });
    const match = DATA_URL.exec(image);
    if (!match || !looksLike(match[1], Buffer.from(match[2], 'base64'))) return res.status(400).json({ message: 'Image is not valid' });
    await FieldPhoto.upsert({ type: req.params.type, image, updatedAt: new Date() });
    res.json({ message: 'Photo saved' });
  } catch (err) { next(err); }
});

router.delete('/:type', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    await FieldPhoto.destroy({ where: { type: req.params.type } });
    res.status(204).end();
  } catch (err) { next(err); }
});

export default router;
