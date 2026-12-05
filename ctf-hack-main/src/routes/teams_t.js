import { Router } from 'express';
import { requireLogin } from '../middleware/requireLogin.js';
import { RegError } from '../services/registration_t.js';
import { createTeam, sendJoinRequest } from '../services/teams_t.js';

const router = Router();

function sendError(res, err) {
  if (err instanceof RegError) {
    return res.status(err.http).json({ status: err.code, message: err.message });
  }
  console.error(err);
  res.status(500).json({ status: 'server_error', message: 'Server error. Try again.' });
}

// POST /api/teams   body: { teamName }
router.post('/', requireLogin, async (req, res) => {
  try {
    res.status(201).json(await createTeam(req.body.teamName, req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/teams/:teamId/requests   (demande à rejoindre la team)
router.post('/:teamId/requests', requireLogin, async (req, res) => {
  try {
    const teamId = Number(req.params.teamId);
    if (!Number.isInteger(teamId) || teamId < 1) {
      throw new RegError('not_found', "This team doesn't exist.", 404);
    }
    res.status(201).json(await sendJoinRequest(teamId, req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

export default router;