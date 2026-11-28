import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { getOne, update } from '../controllers/settingController.js';

const router = Router();

router.get('/:key', authMiddleware, authorizeAdmin, getOne);
router.put('/:key', authMiddleware, authorizeAdmin, update);

export default router;
