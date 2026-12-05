import { pool } from '../db.js';
import { RegError } from './registration_t.js';

// Requests en attente adressées à l'utilisateur (les plus anciennes d'abord)
export async function listIncoming(userId) {
  const { rows } = await pool.query(
    `SELECT r.request_id, r.message, r.created_at,
            s.id AS sender_id, s.username AS sender_name,
            t.id AS team_id, t.team_name,
            (t.captain_id = r.receiver_id) AS is_join_request
       FROM team_requests r
       JOIN users s ON s.id = r.sender_id
       JOIN teams t ON t.id = r.team_id
      WHERE r.receiver_id = $1 AND r.req_status = 'pending'
      ORDER BY r.created_at ASC`,
    [userId]
  );

  return rows.map((r) => ({
    requestId: r.request_id,
    kind: r.is_join_request ? 'join_request' : 'invitation',
    teamId: r.team_id,
    teamName: r.team_name,
    fromId: r.sender_id,
    fromName: r.sender_name,
    message: r.message,
    createdAt: r.created_at,
  }));
}

// action = 'accept' ou 'reject'
export async function respondToRequest(requestId, userId, action) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const q = await client.query(
      `SELECT r.sender_id, r.receiver_id, r.team_id, r.req_status, t.captain_id
         FROM team_requests r
         JOIN teams t ON t.id = r.team_id
        WHERE r.request_id = $1
          FOR UPDATE OF r`,
      [requestId]
    );
    if (q.rowCount === 0) throw new RegError('not_found', 'Request not found.', 404);
    const req = q.rows[0];

    if (req.receiver_id !== userId) {
      throw new RegError('forbidden', 'This request is not for you.', 403);
    }
    if (req.req_status !== 'pending') {
      throw new RegError('already_answered', 'This request was already answered.', 409);
    }

    if (action === 'accept') {
      // demande pour rejoindre -> on ajoute l'expéditeur ; invitation -> on s'ajoute soi-même
      const newMember = req.captain_id === req.receiver_id ? req.sender_id : req.receiver_id;
      await client.query(
        'INSERT INTO team_members (team_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.team_id, newMember]
      );
    }

    const newStatus = action === 'accept' ? 'accepted' : 'rejected';
    await client.query(
      'UPDATE team_requests SET req_status = $1, responded_at = NOW() WHERE request_id = $2',
      [newStatus, requestId]
    );

    await client.query('COMMIT');
    return { status: newStatus };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}