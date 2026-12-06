import { Router } from 'express';
import { requireLogin } from '../middleware/requireLogin.js';
import { RegError, checkRegistration, registerTeam, listEventTeams, eventsSummary } from '../services/registration_t.js';

const router = Router();

// Erreur "prévue" (RegError) -> message pour l'utilisateur ; sinon vrai bug -> 500
function sendError(res, err) {
  if (err instanceof RegError) {
    return res.status(err.http).json({ status: err.code, message: err.message });
  }
  console.error(err);
  res.status(500).json({ status: 'server_error', message: 'Server error. Try again.' });
}

function parseEventId(req) {
  const id = Number(req.params.eventId);
  if (!Number.isInteger(id) || id < 1) {
    throw new RegError('event_not_found', 'Event not found.', 404);
  }
  return id;
}

// POST /api/events/:eventId/register/check   body: { teamName }
// Étape 1 du pop-up : on vérifie, on ne modifie rien
router.post('/:eventId/register/check', requireLogin, async (req, res) => {
  try {
    const eventId = parseEventId(req);
    const teamName = String(req.body.teamName || '').trim();
    if (!teamName) throw new RegError('invalid', 'Enter a team name.');

    res.json(await checkRegistration(eventId, teamName, req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/events/:eventId/register   body: { teamId, userIds: [..] }
// Étape 2 du pop-up : on enregistre le subset choisi
router.post('/:eventId/register', requireLogin, async (req, res) => {
  try {
    const eventId = parseEventId(req);
    const { teamId, userIds } = req.body;
    if (!Number.isInteger(teamId) || !Array.isArray(userIds)) {
      throw new RegError('invalid', 'Invalid request.');
    }

    res.json(await registerTeam(eventId, teamId, userIds, req.userId));
  } catch (err) {
    sendError(res, err);
  }
});
// GET /api/events/:eventId/teams   (publique, sans login)
router.get('/:eventId/teams', async (req, res) => {
  try {
    res.json(await listEventTeams(parseEventId(req)));
  } catch (err) {
    sendError(res, err);
  }
});
// GET /api/events/summary?ids=9,10,11   (publique)
router.get('/summary', async (req, res) => {
  try {
    const ids = String(req.query.ids || '')
      .split(',')
      .map(Number)
      .filter((n) => Number.isInteger(n) && n > 0)
      .slice(0, 50);
    res.json(await eventsSummary(ids));
  } catch (err) {
    sendError(res, err);
  }
});

export default router;