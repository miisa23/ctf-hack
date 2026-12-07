import { pool } from '../db.js';
import { RegError } from './registration_t.js';

// Qui doit répondre à une request en attente :
//   invite -> le joueur invité (receiver)
//   join   -> le captain ACTUEL de la team (même si le captain a changé depuis l'envoi)
const INCOMING_WHERE = `r.req_status = 'pending'
   AND ((r.req_type = 'invite' AND r.receiver_id = $1)
     OR (r.req_type = 'join'   AND t.captain_id  = $1))`;

// Requests en attente pour l'utilisateur (les plus anciennes d'abord)
export async function listIncoming(userId) {
  const { rows } = await pool.query(
    `SELECT r.request_id, r.req_type, r.message, r.created_at,
            s.id AS sender_id, s.username AS sender_name,
            t.id AS team_id, t.team_name
       FROM team_requests r
       JOIN users s ON s.id = r.sender_id
       JOIN teams t ON t.id = r.team_id
      WHERE ${INCOMING_WHERE}
      ORDER BY r.created_at ASC`,
    [userId]
  );

  return rows.map((r) => ({
    requestId: r.request_id,
    kind: r.req_type === 'join' ? 'join_request' : 'invitation',
    teamId: r.team_id,
    teamName: r.team_name,
    fromId: r.sender_id,
    fromName: r.sender_name,
    message: r.message,
    createdAt: r.created_at,
  }));
}

export async function countIncoming(userId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n
       FROM team_requests r
       JOIN teams t ON t.id = r.team_id
      WHERE ${INCOMING_WHERE}`,
    [userId]
  );
  return rows[0].n;
}

// Requests envoyées par l'utilisateur : en attente d'abord, puis les plus récentes
export async function listOutgoing(userId) {
  const { rows } = await pool.query(
    `SELECT r.request_id, r.req_type, r.req_status, r.created_at, r.responded_at,
            t.id AS team_id, t.team_name, u.username AS receiver_name
       FROM team_requests r
       JOIN teams t ON t.id = r.team_id
       JOIN users u ON u.id = r.receiver_id
      WHERE r.sender_id = $1
      ORDER BY (r.req_status = 'pending') DESC, COALESCE(r.responded_at, r.created_at) DESC
      LIMIT 20`,
    [userId]
  );

  return rows.map((r) => ({
    requestId: r.request_id,
    kind: r.req_type === 'join' ? 'join_request' : 'invitation',
    teamId: r.team_id,
    teamName: r.team_name,
    toName: r.receiver_name,
    status: r.req_status,
    createdAt: r.created_at,
    respondedAt: r.responded_at,
  }));
}

// action = 'accept' ou 'reject'
export async function respondToRequest(requestId, userId, action) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const q = await client.query(
      `SELECT r.req_type, r.sender_id, r.receiver_id, r.team_id, r.req_status,
              t.captain_id, t.team_name
         FROM team_requests r
         JOIN teams t ON t.id = r.team_id
        WHERE r.request_id = $1
          FOR UPDATE OF r`,
      [requestId]
    );
    if (q.rowCount === 0) throw new RegError('not_found', 'Request not found.', 404);
    const req = q.rows[0];

    const answerer = req.req_type === 'join' ? req.captain_id : req.receiver_id;
    if (answerer !== userId) {
      throw new RegError('forbidden', 'This request is not for you.', 403);
    }
    if (req.req_status !== 'pending') {
      throw new RegError('already_answered', 'This request was already answered.', 409);
    }

    let newStatus;
    if (action === 'accept') {
      // demande pour rejoindre -> on ajoute l'expéditeur ; invitation -> on s'ajoute soi-même
      const newMember = req.req_type === 'join' ? req.sender_id : req.receiver_id;
      await client.query(
        'INSERT INTO team_members (team_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.team_id, newMember]
      );
      // ferme aussi les autres requests en attente qui faisaient entrer ce joueur dans cette team
      // (ex : il avait demandé à rejoindre ET le captain l'avait invité)
      await client.query(
        `UPDATE team_requests SET req_status = 'accepted', responded_at = NOW()
          WHERE team_id = $1 AND req_status = 'pending'
            AND ((req_type = 'invite' AND receiver_id = $2)
              OR (req_type = 'join'   AND sender_id   = $2))`,
        [req.team_id, newMember]
      );
      newStatus = 'accepted';
    } else {
      await client.query(
        `UPDATE team_requests SET req_status = 'rejected', responded_at = NOW()
          WHERE request_id = $1`,
        [requestId]
      );
      newStatus = 'rejected';
    }

    await client.query('COMMIT');
    return { status: newStatus, teamId: req.team_id, teamName: req.team_name };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// L'expéditeur retire une request encore en attente
export async function cancelRequest(requestId, userId) {
  const del = await pool.query(
    `DELETE FROM team_requests
      WHERE request_id = $1 AND sender_id = $2 AND req_status = 'pending'`,
    [requestId, userId]
  );
  if (del.rowCount > 0) return { status: 'cancelled' };

  const q = await pool.query(
    'SELECT sender_id FROM team_requests WHERE request_id = $1',
    [requestId]
  );
  if (q.rowCount === 0) throw new RegError('not_found', 'Request not found.', 404);
  if (q.rows[0].sender_id !== userId) {
    throw new RegError('forbidden', 'You did not send this request.', 403);
  }
  throw new RegError('already_answered', 'This request was already answered.', 409);
}
