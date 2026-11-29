import { Router } from 'express';
import { register, login, getMe, updateMe, forgotPassword, resetPassword, telegramLink } from '../controllers/usercontroller.js';
import { authMiddleware } from '../middleware/auth.js';
import { validate } from '../validation/validate.js';
import { registerBody, loginBody, forgotBody, resetBody, updateMeBody } from '../validation/auth.js';

const router = Router();
router.post('/register', validate({ body: registerBody }), register);
router.post('/login', validate({ body: loginBody }), login);
router.post('/forgot-password', validate({ body: forgotBody }), forgotPassword);
router.post('/reset-password', validate({ body: resetBody }), resetPassword);
router.post('/telegram-link', authMiddleware, telegramLink);
router.get('/me', authMiddleware, getMe);
router.patch('/me', authMiddleware, validate({ body: updateMeBody }), updateMe);

export default router;
