import { Router } from 'express';
import { requireLogin } from '../middleware/requireLogin.js';
import { getDashboard } from '../services/dashboard_t.js';

const router = Router();

// GET /api/me/dashboard
router.get('/dashboard', requireLogin, async (req, res) => {
  try {
    res.json(await getDashboard(req.userId));
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'server_error', message: 'Server error. Try again.' });
  }
});

export default router;