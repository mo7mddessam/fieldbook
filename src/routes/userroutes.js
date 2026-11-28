import { Router } from 'express';
import { register, login, getMe, updateMe } from '../controllers/usercontroller.js';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../validation/validate.js';
import { registerBody, loginBody } from '../validation/auth.js';

const router = Router();
router.post('/register', validate({ body: registerBody }), register);
router.post('/login', validate({ body: loginBody }), login);
router.get('/me', authMiddleware, getMe);
router.patch('/me', authMiddleware, updateMe);

export default router;
