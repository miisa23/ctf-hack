// src/routes/me-teams.js
//
// The "My teams" part of the dashboard:
//   GET  /api/me/teams        -> the teams I am a member of
//   POST /api/teams           -> create a team (I become captain AND first member)
//   POST /api/teams/:id/leave -> leave a team
//
// A team is one single kind: anyone can join or leave, and it is not tied to
// one event (event registrations live in the event_registrations table).
 
import { Router } from "express";
import { pool } from "../db.js"; // <-- use the same import line as in auth.js
 
const router = Router();
 
// ---------- GET /api/me/teams ----------
router.get("/teams", async (req, res) => {
  const userId = req.session.userId; // <-- same session key as auth.js
  if (!userId) {
    return res.status(401).json({ status: "error", message: "Not logged in." });
  }
 
  try {
    // "me" = my own row in team_members (this finds the teams I am in).
    // "all_m" = every member row of those teams (we count them).
    const result = await pool.query(
      `SELECT t.id,
              t.team_name,
              cap.username AS captain,
              (t.captain_id = $1) AS is_captain,
              COUNT(all_m.user_id)::int AS member_count
       FROM team_members me
       JOIN teams t ON t.id = me.team_id
       JOIN users cap ON cap.id = t.captain_id
       JOIN team_members all_m ON all_m.team_id = t.id
       WHERE me.user_id = $1
       GROUP BY t.id, cap.username
       ORDER BY t.created_at DESC`,
      [userId],
    );
 
    res.json({
      teams: result.rows.map((row) => ({
        id: row.id,
        teamName: row.team_name,
        captain: row.captain,
        isCaptain: row.is_captain,
        memberCount: row.member_count,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not load teams." });
  }
});
 
// ---------- POST /api/teams ----------
// Body: { teamName: "null pointers" }
router.post("/teams", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return res.status(401).json({ status: "error", message: "Not logged in." });
  }
 
  const teamName = String(req.body.teamName || "").trim();
  if (teamName.length < 3 || teamName.length > 50) {
    return res.status(400).json({
      status: "error",
      message: "Team name must be 3 to 50 characters.",
    });
  }
 
  try {
    // Step 1: create the team with me as captain.
    const teamResult = await pool.query(
      "INSERT INTO teams (team_name, captain_id) VALUES ($1, $2) RETURNING id",
      [teamName, userId],
    );
    const teamId = teamResult.rows[0].id;
 
    // Step 2: add me to team_members too (the captain is also a member).
    // If this fails, delete the team again so we never keep a team with 0 members.
    try {
      await pool.query(
        "INSERT INTO team_members (team_id, user_id) VALUES ($1, $2)",
        [teamId, userId],
      );
    } catch (err) {
      await pool.query("DELETE FROM teams WHERE id = $1", [teamId]);
      throw err;
    }
 
    res.status(201).json({ status: "created", message: "Team created." });
  } catch (err) {
    // 23505 = Postgres "unique violation" (team_name is UNIQUE)
    if (err.code === "23505") {
      return res.status(409).json({
        status: "error",
        message: "That team name is already taken.",
      });
    }
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not create team." });
  }
});
 
// ---------- POST /api/teams/:id/leave ----------
router.post("/teams/:id/leave", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return res.status(401).json({ status: "error", message: "Not logged in." });
  }
 
  const teamId = Number(req.params.id);
  if (!Number.isInteger(teamId)) {
    return res.status(400).json({ status: "error", message: "Invalid team." });
  }
 
  try {
    // Am I really a member of this team?
    const memberResult = await pool.query(
      `SELECT t.captain_id
       FROM team_members tm
       JOIN teams t ON t.id = tm.team_id
       WHERE tm.team_id = $1 AND tm.user_id = $2`,
      [teamId, userId],
    );
    if (memberResult.rows.length === 0) {
      return res.status(404).json({
        status: "error",
        message: "You are not a member of this team.",
      });
    }
 
    // A team always needs a captain (teams.captain_id is NOT NULL), so if the
    // captain leaves we must pass the captain role on first.
    if (memberResult.rows[0].captain_id === userId) {
      // The member who joined the earliest becomes the new captain.
      const nextResult = await pool.query(
        `SELECT user_id FROM team_members
         WHERE team_id = $1 AND user_id <> $2
         ORDER BY joined_at
         LIMIT 1`,
        [teamId, userId],
      );
 
      if (nextResult.rows.length === 0) {
        // I was the only member: nobody is left, so delete the whole team.
        await pool.query("DELETE FROM teams WHERE id = $1", [teamId]);
        return res.json({ status: "left", message: "Team deleted (you were the last member)." });
      }
 
      await pool.query("UPDATE teams SET captain_id = $1 WHERE id = $2", [
        nextResult.rows[0].user_id,
        teamId,
      ]);
    }
 
    await pool.query(
      "DELETE FROM team_members WHERE team_id = $1 AND user_id = $2",
      [teamId, userId],
    );
 
    res.json({ status: "left", message: "You left the team." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not leave team." });
  }
});
 
export default router;