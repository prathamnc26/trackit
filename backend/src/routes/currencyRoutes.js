import { Router } from 'express';
import { getRates, listCurrencies } from '../controllers/currencyController.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { User } from '../models/User.js';

const router = Router();

async function optionalAuth(req, _res, next) {
  try {
    const token =
      req.cookies?.accessToken ||
      (req.headers.authorization?.startsWith('Bearer ')
        ? req.headers.authorization.slice(7).trim()
        : null);
    if (token) {
      const payload = verifyAccessToken(token);
      req.user = await User.findById(payload.sub);
    }
  } catch {
    // Ignore invalid/expired optional auth
  }
  next();
}

router.get('/', listCurrencies);
router.get('/rates', optionalAuth, getRates);

export default router;
