import { pool } from '../db.js';
import MaxHeap from '../structures/MaxHeap.js';

// a passe AVANT b si better(a, b) > 0
function better(a, b) {
  return (
    a.eventsPlayed - b.eventsPlayed ||   // plus d'events terminés = mieux
    a.lastTs - b.lastTs ||               // participation la plus récente = mieux
    b.name.localeCompare(a.name)         // sinon ordre alphabétique
  );
}

export async function getLeaderboard(limit = 50) {
  const [scores, next] = await Promise.all([
    pool.query(
      `SELECT t.id, t.team_name, u.username AS captain_name, u.country,
              (COUNT(er.reg_id) FILTER (WHERE e.ends_at < NOW()))::int AS events_played,
              MAX(e.ends_at) FILTER (WHERE e.ends_at < NOW()) AS last_event_at
         FROM teams t
         JOIN users u ON u.id = t.captain_id
         LEFT JOIN event_registrations er ON er.team_id = t.id
         LEFT JOIN events e ON e.id = er.event_id AND e.approval_status = 'approved'
        GROUP BY t.id, t.team_name, u.username, u.country`
    ),
    pool.query(
      `SELECT id, title, starts_at
         FROM events
        WHERE approval_status = 'approved' AND starts_at > NOW()
        ORDER BY starts_at
        LIMIT 1`
    ),
  ]);

  const teams = scores.rows.map((r) => ({
    id: r.id,
    name: r.team_name,
    captain: r.captain_name,
    country: r.country,
    eventsPlayed: r.events_played,
    lastEventAt: r.last_event_at,
    lastTs: r.last_event_at ? r.last_event_at.getTime() : 0,
  }));

  // MaxHeap construit en O(n), puis une extraction O(log n) par place du classement
  const heap = MaxHeap.from(teams, better);
  const ranking = [];
  while (!heap.isEmpty() && ranking.length < limit) {
    const { lastTs, ...team } = heap.pop();
    ranking.push({ rank: ranking.length + 1, ...team });
  }

  const n = next.rows[0];
  return {
    teams: ranking,
    nextEvent: n ? { id: n.id, title: n.title, startsAt: n.starts_at } : null,
  };
}