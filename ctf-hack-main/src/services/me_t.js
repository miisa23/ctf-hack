import { pool } from '../db.js';

export async function getDashboard(userId) {
  const [teams, events, pending, sent] = await Promise.all([
    // mes teams globales
    pool.query(
      `SELECT t.id, t.team_name, c.username AS captain_name,
              (t.captain_id = $1) AS is_captain,
              (SELECT COUNT(*)::int FROM team_members m WHERE m.team_id = t.id) AS members,
              (SELECT COUNT(*)::int FROM event_registrations er WHERE er.team_id = t.id) AS events
         FROM team_members tm
         JOIN teams t ON t.id = tm.team_id
         JOIN users c ON c.id = t.captain_id
        WHERE tm.user_id = $1
        ORDER BY (t.captain_id = $1) DESC, t.team_name`,
      [userId]
    ),

    // les events où je joue (les à-venir d'abord, les terminés à la fin)
    pool.query(
      `SELECT e.id, e.title, e.format, e.starts_at, e.ends_at, t.team_name,
              CASE
                WHEN e.ends_at < NOW() THEN 'finished'
                WHEN e.starts_at <= NOW() THEN 'active'
                ELSE 'upcoming'
              END AS e_status
         FROM event_team_members etm
         JOIN events e ON e.id = etm.event_id
         JOIN event_registrations er ON er.reg_id = etm.reg_id
         JOIN teams t ON t.id = er.team_id
        WHERE etm.user_id = $1
        ORDER BY (e.ends_at < NOW()), e.starts_at`,
      [userId]
    ),

    // requests en attente pour moi
    pool.query(
      `SELECT COUNT(*)::int AS n
         FROM team_requests
        WHERE receiver_id = $1 AND req_status = 'pending'`,
      [userId]
    ),

    // mes demandes envoyées à un captain
    pool.query(
      `SELECT r.request_id, t.team_name, r.req_status, r.created_at
         FROM team_requests r
         JOIN teams t ON t.id = r.team_id
        WHERE r.sender_id = $1 AND t.captain_id = r.receiver_id
        ORDER BY r.created_at DESC
        LIMIT 10`,
      [userId]
    ),
  ]);

  return {
    teams: teams.rows.map((r) => ({
      id: r.id,
      name: r.team_name,
      captain: r.captain_name,
      isCaptain: r.is_captain,
      members: r.members,
      events: r.events,
    })),
    events: events.rows.map((r) => ({
      id: r.id,
      title: r.title,
      format: r.format,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      teamName: r.team_name,
      status: r.e_status,
    })),
    pendingRequests: pending.rows[0].n,
    sentRequests: sent.rows.map((r) => ({
      requestId: r.request_id,
      teamName: r.team_name,
      status: r.req_status,
      createdAt: r.created_at,
    })),
  };
}