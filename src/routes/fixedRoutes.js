import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { list, create, skip, restore, cancel } from '../controllers/fixedController.js';
import { validate } from '../validation/validate.js';
import { createFixedBody, fixedDayParams } from '../validation/fixed.js';
import { idParams } from '../validation/common.js';

const router = Router();
router.use(authMiddleware, authorizeAdmin);

router.get('/', list);
router.post('/', validate({ body: createFixedBody }), create);
router.patch('/:id/days/:date/skip', validate({ params: fixedDayParams }), skip);
router.patch('/:id/days/:date/restore', validate({ params: fixedDayParams }), restore);
router.delete('/:id', validate({ params: idParams }), cancel);

export default router;
