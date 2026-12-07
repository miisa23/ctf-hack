import { pool } from '../db.js';
import DynamicArray from '../structures/DynamicArray.js';

// Une erreur "prévue" (team introuvable, event plein...) avec un code et un status HTTP
export class RegError extends Error {
  constructor(code, message, http = 400) {
    super(message);
    this.code = code;
    this.http = http;
  }
}

// Membres de la team GLOBALE : rows (affichage) + DynamicArray d'ids (checks)
async function loadRoster(db, teamId) {
  const { rows } = await db.query(
    `SELECT u.id, u.username
       FROM team_members tm
       JOIN users u ON u.id = tm.user_id
      WHERE tm.team_id = $1
      ORDER BY tm.joined_at`,
    [teamId]
  );
  const ids = new DynamicArray();
  for (const r of rows) ids.push(r.id);
  return { rows, ids };
}

// Récupère l'event et vérifie qu'il est ouvert
async function getOpenEvent(db, eventId, lock = false) {
  const { rows } = await db.query(
    `SELECT id, max_teams, max_team_size, approval_status, ends_at
       FROM events WHERE id = $1 ${lock ? 'FOR UPDATE' : ''}`,
    [eventId]
  );
  if (rows.length === 0) throw new RegError('event_not_found', 'Event not found.', 404);
  const ev = rows[0];
  if (ev.approval_status !== 'approved') throw new RegError('event_closed', 'This event is not open.', 403);
  if (new Date(ev.ends_at) < new Date()) throw new RegError('event_over', 'This event is over.', 403);
  return ev;
}

async function countTeams(db, eventId) {
  const { rows } = await db.query(
    'SELECT COUNT(*)::int AS n FROM event_registrations WHERE event_id = $1',
    [eventId]
  );
  return rows[0].n;
}

// ÉTAPE 1 du pop-up : on vérifie, on ne modifie rien
// ÉTAPE 1 du pop-up : on vérifie, on ne modifie rien
export async function checkRegistration(eventId, teamName, userId) {
  const event = await getOpenEvent(pool, eventId);

  // 0. l'utilisateur est-il déjà dans une team de cet event ?
  const mine = await pool.query(
    `SELECT t.team_name
       FROM event_team_members etm
       JOIN event_registrations er ON er.reg_id = etm.reg_id
       JOIN teams t ON t.id = er.team_id
      WHERE etm.event_id = $1 AND etm.user_id = $2`,
    [eventId, userId]
  );
  if (mine.rowCount > 0) {
    throw new RegError(
      'already_in_event',
      `You are already registered in this event with the team "${mine.rows[0].team_name}".`,
      409
    );
  }

  // 1. la team globale existe ?
  const t = await pool.query('SELECT id, team_name, captain_id FROM teams WHERE team_name = $1', [teamName]);
  if (t.rowCount === 0) throw new RegError('not_found', "This team doesn't exist.", 404);
  const team = t.rows[0];

  // 2. l'utilisateur en fait partie ? sinon il pourra envoyer une request au captain
  const roster = await loadRoster(pool, team.id);
  if (!roster.ids.includes(userId)) {
    return { status: 'not_member', teamId: team.id, teamName: team.team_name };
  }

  // 3. team déjà inscrite à cet event ?
  const dup = await pool.query(
    'SELECT 1 FROM event_registrations WHERE event_id = $1 AND team_id = $2',
    [eventId, team.id]
  );
  if (dup.rowCount > 0) throw new RegError('already_registered', 'This team is already registered.', 409);

  // 4. reste-t-il de la place pour une team de plus ?
  if ((await countTeams(pool, eventId)) >= event.max_teams) {
    throw new RegError('event_full', 'This event is full.', 409);
  }

  // 5. quels membres sont déjà pris dans une autre team locale de cet event ?
  const busy = await pool.query(
    'SELECT user_id FROM event_team_members WHERE event_id = $1 AND user_id = ANY($2::int[])',
    [eventId, roster.ids.toArray()]
  );
  const busyIds = new Set(busy.rows.map((r) => r.user_id));

  return {
    status: 'ok',
    teamId: team.id,
    teamName: team.team_name,
    isCaptain: team.captain_id === userId,
    maxTeamSize: event.max_team_size,
    members: roster.rows.map((m) => ({
      id: m.id,
      username: m.username,
      busy: busyIds.has(m.id),
    })),
  };
}

// ÉTAPE 2 du pop-up : l'utilisateur a choisi son subset -> on enregistre (transaction)
export async function registerTeam(eventId, teamId, userIds, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // verrouille la row de l'event : deux inscriptions simultanées passent l'une après l'autre
    const event = await getOpenEvent(client, eventId, true);

    const roster = await loadRoster(client, teamId);
    if (roster.rows.length === 0) throw new RegError('not_found', "This team doesn't exist.", 404);
    if (!roster.ids.includes(userId)) {
      throw new RegError('not_member', 'You are not a member of this team.', 403);
    }

    // construit le subset choisi et vérifie qu'il est inclus dans la team globale
    const chosen = new DynamicArray();
    for (const id of userIds) {
      if (!Number.isInteger(id)) throw new RegError('invalid', 'Invalid player list.');
      if (chosen.includes(id)) continue;                       // doublon ignoré
      if (!roster.ids.includes(id)) {
        throw new RegError('not_in_team', 'A selected player is not in this team.');
      }
      chosen.push(id);
    }
    if (chosen.length === 0) throw new RegError('empty', 'Select at least one player.');
    if (chosen.length > event.max_team_size) {
      throw new RegError('too_many', `Max ${event.max_team_size} players for this event.`);
    }

    if ((await countTeams(client, eventId)) >= event.max_teams) {
      throw new RegError('event_full', 'This event is full.', 409);
    }

    // la team locale
    let regId;
    try {
      const r = await client.query(
        'INSERT INTO event_registrations (event_id, team_id) VALUES ($1, $2) RETURNING reg_id',
        [eventId, teamId]
      );
      regId = r.rows[0].reg_id;
    } catch (err) {
      if (err.code === '23505') {
        throw new RegError('already_registered', 'This team is already registered.', 409);
      }
      throw err;
    }

    // ses joueurs
    try {
      await client.query(
        `INSERT INTO event_team_members (reg_id, team_id, event_id, user_id)
         SELECT $1::int, $2::int, $3::int, UNNEST($4::int[])`,
        [regId, teamId, eventId, chosen.toArray()]
      );
    } catch (err) {
      if (err.code === '23505') {
        throw new RegError('member_busy', 'A selected player is already in another team for this event.', 409);
      }
      throw err;
    }

    await client.query('COMMIT');
    return { status: 'ok', regId, players: chosen.length };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
// Teams inscrites à un event, avec leurs joueurs (public)
export async function listEventTeams(eventId) {
  const ev = await pool.query(
    `SELECT id, title, max_teams, max_team_size, approval_status
       FROM events WHERE id = $1`,
    [eventId]
  );
  if (ev.rowCount === 0 || ev.rows[0].approval_status !== 'approved') {
    throw new RegError('event_not_found', 'Event not found.', 404);
  }
  const event = ev.rows[0];

  const { rows } = await pool.query(
    `SELECT er.reg_id, er.registered_at, t.id AS team_id, t.team_name,
            u.id AS user_id, u.username
       FROM event_registrations er
       JOIN teams t ON t.id = er.team_id
       LEFT JOIN event_team_members etm ON etm.reg_id = er.reg_id
       LEFT JOIN users u ON u.id = etm.user_id
      WHERE er.event_id = $1
      ORDER BY er.registered_at, er.reg_id, u.username`,
    [eventId]
  );

  // une row par joueur -> on regroupe par team locale
  const byReg = new Map();
  for (const r of rows) {
    if (!byReg.has(r.reg_id)) {
      byReg.set(r.reg_id, {
        regId: r.reg_id,
        teamId: r.team_id,
        name: r.team_name,
        registeredAt: r.registered_at,
        players: [],
      });
    }
    if (r.user_id) byReg.get(r.reg_id).players.push({ id: r.user_id, username: r.username });
  }
  const teams = [...byReg.values()];

  return {
    event: {
      id: event.id,
      title: event.title,
      maxTeams: event.max_teams,
      maxTeamSize: event.max_team_size,
    },
    teamsCount: teams.length,
    spotsLeft: Math.max(0, event.max_teams - teams.length),
    teams,
  };
}
// Résumé de capacité pour plusieurs events d'un coup (public)
export async function eventsSummary(ids) {
  if (ids.length === 0) return {};

  const { rows } = await pool.query(
    `SELECT e.id, e.max_teams, e.max_team_size,
            (SELECT COUNT(*)::int FROM event_registrations er WHERE er.event_id = e.id) AS teams
       FROM events e
      WHERE e.id = ANY($1::int[]) AND e.approval_status = 'approved'`,
    [ids]
  );

  const out = {};
  for (const r of rows) {
    out[r.id] = { teams: r.teams, maxTeams: r.max_teams, maxTeamSize: r.max_team_size };
  }
  return out;
}