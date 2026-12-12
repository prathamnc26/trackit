import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyCsrf } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/settingsValidator.js';

const router = Router();

router.use(requireAuth, verifyCsrf);

router.get('/', getSettings);
router.put('/', validate(updateSettingsSchema), updateSettings);

export default router;
