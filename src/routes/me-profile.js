// src/routes/me-profile.js
//
// Everything about the logged-in user's OWN profile:
//   GET /api/skills       -> the list of all skills (used for the clickable chips)
//   GET /api/me/profile   -> my country, bio and skills (each skill has a level)
//   PUT /api/me/profile   -> save my country, bio and skills
//
// NOTE: "level" is not stored on the user. In schema.sql every skill has its own
// level (user_skills.skill_level), so a user can be advanced in pwn and a
// beginner in web at the same time.
 
import { Router } from "express";
import { pool } from "../db.js"; // <-- use the same import line as in auth.js
 
const router = Router();
 
const LEVELS = ["beginner", "intermediate", "advanced"];
 
// ---------- GET /api/skills ----------
// Public list of skill names, e.g. ["blockchain", "cloud", ...]
router.get("/skills", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT skill_name FROM skills ORDER BY skill_name",
    );
    res.json({ skills: result.rows.map((row) => row.skill_name) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not load skills." });
  }
});
 
// ---------- GET /api/me/profile ----------
router.get("/profile", async (req, res) => {
  const userId = req.session.userId; // <-- same session key as auth.js
  if (!userId) {
    return res.status(401).json({ status: "error", message: "Not logged in." });
  }
 
  try {
    const userResult = await pool.query(
      "SELECT username, country, bio FROM users WHERE id = $1",
      [userId],
    );
    if (userResult.rows.length === 0) {
      return res.status(401).json({ status: "error", message: "Not logged in." });
    }
 
    // JOIN skills so we get the skill NAME (not just its id)
    const skillResult = await pool.query(
      `SELECT s.skill_name, us.skill_level
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = $1
       ORDER BY s.skill_name`,
      [userId],
    );
 
    res.json({
      username: userResult.rows[0].username,
      country: userResult.rows[0].country,
      bio: userResult.rows[0].bio,
      skills: skillResult.rows.map((row) => ({
        name: row.skill_name,
        level: row.skill_level,
      })),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not load profile." });
  }
});
 
// ---------- PUT /api/me/profile ----------
// Body: { country: "UZ", bio: "...", skills: [{ name: "pwn", level: "advanced" }, ...] }
router.put("/profile", async (req, res) => {
  const userId = req.session.userId;
  if (!userId) {
    return res.status(401).json({ status: "error", message: "Not logged in." });
  }
 
  // 1. Clean and check what the browser sent (never trust the browser)
  const country = String(req.body.country || "").trim().toUpperCase();
  const bio = String(req.body.bio || "").trim();
  const skills = Array.isArray(req.body.skills) ? req.body.skills : [];
 
  if (country !== "" && !/^[A-Z]{2}$/.test(country)) {
    return res.status(400).json({
      status: "error",
      message: "Country must be a 2-letter code, like UZ.",
    });
  }
  if (bio.length > 300) {
    return res.status(400).json({
      status: "error",
      message: "Bio can be at most 300 characters.",
    });
  }
  for (const skill of skills) {
    if (!LEVELS.includes(skill.level)) {
      return res.status(400).json({ status: "error", message: "Invalid skill level." });
    }
  }
 
  try {
    // 2. Save country and bio (empty text becomes NULL in the database)
    await pool.query("UPDATE users SET country = $1, bio = $2 WHERE id = $3", [
      country || null,
      bio || null,
      userId,
    ]);
 
    // 3. Replace the skills: delete the old rows, insert the new ones.
    //    The INSERT looks up the skill id by name, so a skill name that does
    //    not exist in the skills table is simply ignored.
    await pool.query("DELETE FROM user_skills WHERE user_id = $1", [userId]);
    for (const skill of skills) {
      await pool.query(
        `INSERT INTO user_skills (user_id, skill_id, skill_level)
         SELECT $1::int, id, $3::text FROM skills WHERE skill_name = $2
         ON CONFLICT DO NOTHING`,
        [userId, skill.name, skill.level],
      );
    }
 
    res.json({ status: "ok", message: "Profile saved." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ status: "error", message: "Could not save profile." });
  }
});
 
export default router;