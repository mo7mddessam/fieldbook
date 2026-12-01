import express, { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { FieldPhoto } from '../models/index.js';

const router = Router();

const TYPES = ['5', '7', '11'];
const MAX_CHARS = 700000;
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;

function isRealImage(mime, buf) {
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/png') {
    return buf.subarray(0, 4).toString('hex') === '89504e47';
  }
  if (mime === 'image/webp') {
    return buf.subarray(0, 4).toString() === 'RIFF'
        && buf.subarray(8, 12).toString() === 'WEBP';
  }
  return false;
}

router.param('type', (req, res, next, type) => {
  if (!TYPES.includes(type)) {
    return res.status(404).json({ message: 'Photo not found' });
  }
  next();
});

router.get('/:type/image', async (req, res, next) => {
  try {
    const row = await FieldPhoto.findByPk(req.params.type);
    const match = row && DATA_URL.exec(row.image);

    if (!match) {
      return res.status(404).json({ message: 'Photo not found' });
    }

    const [, mime, base64] = match;

    res.set({
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(Buffer.from(base64, 'base64'));
  } catch (err) {
    next(err);
  }
});

router.put(
  '/:type',
  authMiddleware,
  authorizeAdmin,
  express.json({ limit: '1mb' }),
  async (req, res, next) => {
    try {
      const image = String(req.body?.image || '');

      if (image.length > MAX_CHARS) {
        return res.status(413).json({ message: 'Image is too large' });
      }

      const match = DATA_URL.exec(image);
      if (!match) {
        return res.status(400).json({ message: 'Image is not valid' });
      }

      const [, mime, base64] = match;
      if (!isRealImage(mime, Buffer.from(base64, 'base64'))) {
        return res.status(400).json({ message: 'Image is not valid' });
      }

      await FieldPhoto.upsert({
        type: req.params.type,
        image,
        updatedAt: new Date(),
      });

      res.json({ message: 'Photo saved' });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/:type', authMiddleware, authorizeAdmin, async (req, res, next) => {
  try {
    await FieldPhoto.destroy({ where: { type: req.params.type } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
