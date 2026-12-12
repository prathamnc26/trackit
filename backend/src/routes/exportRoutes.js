import { Router } from 'express';
import { exportCsv, exportExcelCsv, exportPdf } from '../controllers/exportController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/csv', exportCsv);
router.get('/excel-csv', exportExcelCsv);
router.get('/pdf', exportPdf);

export default router;
