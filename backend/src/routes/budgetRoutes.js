import { Router } from 'express';
import {
  createBudget,
  deleteBudget,
  listBudgets,
  updateBudget,
} from '../controllers/budgetController.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createBudgetSchema, updateBudgetSchema } from '../validators/budgetValidator.js';

const router = Router();

router.use(requireAuth, verifyCsrf);

router.get('/', listBudgets);
router.post('/', validate(createBudgetSchema), createBudget);
router.put('/:id', validate(updateBudgetSchema), updateBudget);
router.delete('/:id', deleteBudget);

export default router;
