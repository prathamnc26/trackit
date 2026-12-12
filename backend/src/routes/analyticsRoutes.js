import { Router } from 'express';
import { categories, monthly, overview, yearly } from '../controllers/analyticsController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/overview', overview);
router.get('/categories', categories);
router.get('/monthly', monthly);
router.get('/yearly', yearly);

export default router;
