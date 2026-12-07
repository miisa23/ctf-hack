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

// Message optionnel joint à une request (vide -> texte par défaut)
function cleanMessage(message, fallback) {
  const text = String(message ?? '').trim().slice(0, 300);
  return text || fallback;
}

async function getTeam(teamId) {
  const t = await pool.query(
    'SELECT id, team_name, captain_id FROM teams WHERE id = $1',
    [teamId]
  );
  if (t.rowCount === 0) throw new RegError('not_found', "This team doesn't exist.", 404);
  return t.rows[0];
}

async function isMember(teamId, userId) {
  const m = await pool.query(
    'SELECT 1 FROM team_members WHERE team_id = $1 AND user_id = $2',
    [teamId, userId]
  );
  return m.rowCount > 0;
}

// Une request en attente qui ferait entrer userId dans teamId (dans un sens ou dans l'autre)
async function findPending(teamId, userId) {
  const { rows } = await pool.query(
    `SELECT req_type FROM team_requests
      WHERE team_id = $1 AND req_status = 'pending'
        AND ((req_type = 'invite' AND receiver_id = $2)
          OR (req_type = 'join'   AND sender_id   = $2))
      LIMIT 1`,
    [teamId, userId]
  );
  return rows[0]?.req_type ?? null;
}

export async function findTeamByName(teamName) {
  const name = String(teamName || '').trim();
  if (!name) throw new RegError('invalid', 'Enter a team name.');
  const t = await pool.query('SELECT id FROM teams WHERE team_name = $1', [name]);
  if (t.rowCount === 0) throw new RegError('not_found', "This team doesn't exist.", 404);
  return t.rows[0].id;
}

// Un joueur demande à rejoindre une team -> la request va au captain
export async function sendJoinRequest(teamId, userId, message) {
  const team = await getTeam(teamId);

  if (await isMember(teamId, userId)) {
    throw new RegError('already_member', 'You are already a member of this team.', 409);
  }

  const pending = await findPending(teamId, userId);
  if (pending === 'invite') {
    throw new RegError(
      'already_invited',
      `"${team.team_name}" already invited you. Accept the invitation in your dashboard.`,
      409
    );
  }
  if (pending === 'join') {
    throw new RegError('already_pending', 'You already sent a request to this team.', 409);
  }

  try {
    await pool.query(
      `INSERT INTO team_requests (req_type, sender_id, receiver_id, team_id, message)
       VALUES ('join', $1, $2, $3, $4)`,
      [userId, team.captain_id, teamId, cleanMessage(message, 'I would like to join your team.')]
    );
  } catch (err) {
    if (err.code === '23505') {
      throw new RegError('already_pending', 'You already sent a request to this team.', 409);
    }
    throw err;
  }

  return { status: 'sent', teamName: team.team_name };
}

// Le captain invite un joueur (par username ou par id) -> la request va au joueur
export async function inviteUser(teamId, captainId, { username, userId }, message) {
  const team = await getTeam(teamId);
  if (team.captain_id !== captainId) {
    throw new RegError('forbidden', 'Only the team captain can invite players.', 403);
  }

  let target;
  if (Number.isInteger(userId)) {
    target = await pool.query('SELECT id, username FROM users WHERE id = $1', [userId]);
  } else {
    const name = String(username || '').trim();
    if (!name) throw new RegError('invalid', 'Enter a username.');
    target = await pool.query(
      `SELECT id, username FROM users WHERE LOWER(username) = LOWER($1)
        ORDER BY (username = $1) DESC LIMIT 1`,
      [name]
    );
  }
  if (target.rowCount === 0) throw new RegError('user_not_found', 'No player with this username.', 404);
  const player = target.rows[0];

  if (player.id === captainId) {
    throw new RegError('invalid', "You can't invite yourself.");
  }
  if (await isMember(teamId, player.id)) {
    throw new RegError('already_member', `${player.username} is already in this team.`, 409);
  }

  const pending = await findPending(teamId, player.id);
  if (pending === 'join') {
    throw new RegError(
      'already_asked',
      `${player.username} already asked to join. Accept their request in your dashboard.`,
      409
    );
  }
  if (pending === 'invite') {
    throw new RegError('already_pending', `${player.username} already has a pending invitation.`, 409);
  }

  try {
    await pool.query(
      `INSERT INTO team_requests (req_type, sender_id, receiver_id, team_id, message)
       VALUES ('invite', $1, $2, $3, $4)`,
      [captainId, player.id, teamId, cleanMessage(message, `Join ${team.team_name}!`)]
    );
  } catch (err) {
    if (err.code === '23505') {
      throw new RegError('already_pending', `${player.username} already has a pending invitation.`, 409);
    }
    throw err;
  }

  return { status: 'sent', teamName: team.team_name, username: player.username };
}
