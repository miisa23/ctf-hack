import { Router } from 'express';
import { requireLogin } from '../middleware/requireLogin.js';
import { RegError } from '../services/registration_t.js';
import { listIncoming, listOutgoing, respondToRequest, cancelRequest } from '../services/joinRequests_t.js';

const router = Router();

function sendError(res, err) {
  if (err instanceof RegError) {
    return res.status(err.http).json({ status: err.code, message: err.message });
  }
  console.error(err);
  res.status(500).json({ status: 'server_error', message: 'Server error. Try again.' });
}

function parseId(req) {
  const id = Number(req.params.requestId);
  if (!Number.isInteger(id) || id < 1) throw new RegError('not_found', 'Request not found.', 404);
  return id;
}

// GET /api/requests/incoming
router.get('/incoming', requireLogin, async (req, res) => {
  try {
    res.json({ requests: await listIncoming(req.userId) });
  } catch (err) {
    sendError(res, err);
  }
});

// GET /api/requests/outgoing   (ce que j'ai envoyé : invitations + demandes)
router.get('/outgoing', requireLogin, async (req, res) => {
  try {
    res.json({ requests: await listOutgoing(req.userId) });
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/requests/:requestId/accept
router.post('/:requestId/accept', requireLogin, async (req, res) => {
  try {
    res.json(await respondToRequest(parseId(req), req.userId, 'accept'));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/requests/:requestId/reject
router.post('/:requestId/reject', requireLogin, async (req, res) => {
  try {
    res.json(await respondToRequest(parseId(req), req.userId, 'reject'));
  } catch (err) {
    sendError(res, err);
  }
});

// POST /api/requests/:requestId/cancel   (l'expéditeur retire sa request en attente)
router.post('/:requestId/cancel', requireLogin, async (req, res) => {
  try {
    res.json(await cancelRequest(parseId(req), req.userId));
  } catch (err) {
    sendError(res, err);
  }
});

export default router;