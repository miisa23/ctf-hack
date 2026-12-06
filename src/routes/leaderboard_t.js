import { Router } from 'express';
import { getLeaderboard } from '../services/leaderboard_t.js';

const router = Router();

// GET /api/leaderboard?limit=50   (publique, sans login)
router.get('/', async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    res.json(await getLeaderboard(limit));
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: 'server_error', message: 'Server error. Try again.' });
  }
});

export default router;