import { Router } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoryController.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import {
  createCategorySchema,
  deleteCategoryQuerySchema,
  updateCategorySchema,
} from '../validators/categoryValidator.js';

const router = Router();

router.use(requireAuth, verifyCsrf);

router.get('/', listCategories);
router.post('/', validate(createCategorySchema), createCategory);
router.put('/:id', validate(updateCategorySchema), updateCategory);
router.delete('/:id', validate(deleteCategoryQuerySchema, 'query'), deleteCategory);

export default router;
