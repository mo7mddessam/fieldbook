import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { getOne, update, readDeposit, updateDeposit, readRules, updateRules } from '../controllers/settingController.js';
import { validate } from '../validation/validate.js';
import { depositBody, rulesBody } from '../validation/setting.js';

const router = Router();

router.get('/deposit', authMiddleware, authorizeAdmin, readDeposit);
router.put('/deposit', authMiddleware, authorizeAdmin, validate({ body: depositBody }), updateDeposit);
router.get('/rules', authMiddleware, authorizeAdmin, readRules);
router.put('/rules', authMiddleware, authorizeAdmin, validate({ body: rulesBody }), updateRules);
router.get('/:key', authMiddleware, authorizeAdmin, getOne);
router.put('/:key', authMiddleware, authorizeAdmin, update);

export default router;
