import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { authorizeAdmin } from '../middleware/authorizeAdmin.js';
import { list, getOne, create, update, remove } from '../controllers/fieldController.js';
import { getSchedule, setSchedule, listClosures, createClosure, deleteClosure } from '../controllers/scheduleController.js';
import { availability } from '../controllers/availabilityController.js';

const router = Router();

router.get('/:id/availability', availability);
router.get('/', list);
router.get('/:id', getOne);
router.post('/', authMiddleware, authorizeAdmin, create);
router.patch('/:id', authMiddleware, authorizeAdmin, update);
router.delete('/:id', authMiddleware, authorizeAdmin, remove);

router.get('/:id/schedule', getSchedule);
router.put('/:id/schedule', authMiddleware, authorizeAdmin, setSchedule);
router.get('/:id/closures', listClosures);
router.post('/:id/closures', authMiddleware, authorizeAdmin, createClosure);
router.delete('/:id/closures/:closureId', authMiddleware, authorizeAdmin, deleteClosure);

export default router;
