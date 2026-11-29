import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { create, confirm, reject, cancel, listMine, listAll, stats } from '../controllers/bookingController.js';
import { validate } from '../validation/validate.js';
import { createBookingBody } from '../validation/booking.js';
import { idParams } from '../validation/common.js';

const router = Router();

router.post('/', authMiddleware, validate({ body: createBookingBody }), create);
router.patch('/:id/cancel', authMiddleware, validate({ params: idParams }), cancel);
router.patch('/:id/confirm', authMiddleware, authorizeAdmin, validate({ params: idParams }), confirm);
router.patch('/:id/reject', authMiddleware, authorizeAdmin, validate({ params: idParams }), reject);
router.get('/stats', authMiddleware, authorizeAdmin, stats);
router.get('/me', authMiddleware, listMine);
router.get('/', authMiddleware, authorizeAdmin, listAll);

export default router;
