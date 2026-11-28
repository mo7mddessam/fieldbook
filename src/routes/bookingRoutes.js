import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { create, confirm, reject, cancel, listMine, listAll } from '../controllers/bookingController.js';
import { validate } from '../validation/validate.js';
import { createBookingBody } from '../validation/booking.js';

const router = Router();

router.post('/', authMiddleware, validate({ body: createBookingBody }), create);
router.patch('/:id/cancel', authMiddleware, cancel);
router.patch('/:id/confirm', authMiddleware, authorizeAdmin, confirm);
router.patch('/:id/reject', authMiddleware, authorizeAdmin, reject);
router.get('/me', authMiddleware, listMine);
router.get('/', authMiddleware, authorizeAdmin, listAll);

export default router;
