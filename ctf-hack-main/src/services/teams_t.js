import { pool } from '../db.js';
import { RegError } from './registration_t.js';

export async function createTeam(teamName, userId) {
  const name = String(teamName || '').trim();
  if (name.length < 3 || name.length > 50) {
    throw new RegError('invalid', 'Team name must be 3 to 50 characters.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // la team, avec l'user comme captain
    const t = await client.query(
      'INSERT INTO teams (team_name, captain_id) VALUES ($1, $2) RETURNING id, team_name',
      [name, userId]
    );
    const team = t.rows[0];

    // le captain est aussi le premier membre
    await client.query(
      'INSERT INTO team_members (team_id, user_id) VALUES ($1, $2)',
      [team.id, userId]
    );

    await client.query('COMMIT');
    return { status: 'created', teamId: team.id, teamName: team.team_name };
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      throw new RegError('name_taken', 'This team name is already taken.', 409);
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function sendJoinRequest(teamId, userId) {
  const t = await pool.query(
    'SELECT id, team_name, captain_id FROM teams WHERE id = $1',
    [teamId]
  );
  if (t.rowCount === 0) throw new RegError('not_found', "This team doesn't exist.", 404);
  const team = t.rows[0];

  // déjà membre ?
  const member = await pool.query(
    'SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId]
  );
  if (member.rowCount > 0) {
    throw new RegError('already_member', 'You are already a member of this team.', 409);
  }

  // la request va au captain ; l'index unique refuse une 2e request en attente
  try {
    await pool.query(
      `INSERT INTO team_requests (sender_id, receiver_id, team_id, message)
       VALUES ($1, $2, $3, $4)`,
      [userId, team.captain_id, teamId, 'I would like to join your team.']
    );
  } catch (err) {
    if (err.code === '23505') {
      throw new RegError('already_pending', 'You already sent a request to this team.', 409);
    }
    throw err;
  }

  return { status: 'sent', teamName: team.team_name };
}