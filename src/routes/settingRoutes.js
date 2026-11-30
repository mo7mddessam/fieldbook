import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { getOne, update, readDeposit, updateDeposit } from '../controllers/settingController.js';
import { validate } from '../validation/validate.js';
import { depositBody } from '../validation/setting.js';

const router = Router();

router.get('/deposit', authMiddleware, authorizeAdmin, readDeposit);
router.put('/deposit', authMiddleware, authorizeAdmin, validate({ body: depositBody }), updateDeposit);
router.get('/:key', authMiddleware, authorizeAdmin, getOne);
router.put('/:key', authMiddleware, authorizeAdmin, update);

export default router;
