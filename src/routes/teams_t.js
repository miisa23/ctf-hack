import { Router } from 'express';
import { requireLogin } from '../middleware/requireLogin.js';
import { RegError } from '../services/registration_t.js';
import { createTeam, sendJoinRequest, inviteUser, findTeamByName } from '../services/teams_t.js';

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

function parseTeamId(req) {
  const teamId = Number(req.params.teamId);
  if (!Number.isInteger(teamId) || teamId < 1) {
    throw new RegError('not_found', "This team doesn't exist.", 404);
  }
  return teamId;
}

// POST /api/teams/join   body: { teamName, message? }   (demande à rejoindre, par nom de team)
router.post('/join', requireLogin, async (req, res) => {
  try {
    const teamId = await findTeamByName(req.body.teamName);
    res.status(201).json(await sendJoinRequest(teamId, req.userId, req.body.message));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/teams/:teamId/requests   body: { message? }   (demande à rejoindre la team)
router.post('/:teamId/requests', requireLogin, async (req, res) => {
  try {
    res.status(201).json(await sendJoinRequest(parseTeamId(req), req.userId, req.body?.message));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/teams/:teamId/invite   body: { username } ou { userId }, message?   (captain only)
router.post('/:teamId/invite', requireLogin, async (req, res) => {
  try {
    const { username, userId, message } = req.body || {};
    res.status(201).json(await inviteUser(parseTeamId(req), req.userId, { username, userId }, message));
  } catch (err) {
    sendError(res, err);
  }
});

export default router;