import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { create, confirm, reject, restore, deposit, createManual, cancel, listMine, listAll, stats, remove, removeMany } from '../controllers/bookingController.js';
import { validate } from '../validation/validate.js';
import { createBookingBody, depositPaidBody, manualBookingBody } from '../validation/booking.js';
import { idParams } from '../validation/common.js';

const router = Router();

router.post('/', authMiddleware, validate({ body: createBookingBody }), create);
router.patch('/:id/cancel', authMiddleware, validate({ params: idParams }), cancel);
router.patch('/:id/confirm', authMiddleware, authorizeAdmin, validate({ params: idParams }), confirm);
router.patch('/:id/reject', authMiddleware, authorizeAdmin, validate({ params: idParams }), reject);
router.patch('/:id/restore', authMiddleware, authorizeAdmin, validate({ params: idParams }), restore);
router.post('/manual', authMiddleware, authorizeAdmin, validate({ body: manualBookingBody }), createManual);
router.patch('/:id/deposit', authMiddleware, authorizeAdmin, validate({ params: idParams, body: depositPaidBody }), deposit);
router.get('/stats', authMiddleware, authorizeAdmin, stats);
router.get('/me', authMiddleware, listMine);
router.get('/', authMiddleware, authorizeAdmin, listAll);
router.delete('/:id', authMiddleware, authorizeAdmin, validate({ params: idParams }), remove);
router.delete('/', authMiddleware, authorizeAdmin, removeMany);
export default router;
