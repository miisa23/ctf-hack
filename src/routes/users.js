import express from 'express';
import { pool } from '../db.js';
import { usernameTrie } from '../structures/TrieStore.js';
import { buildUserList, getPage } from '../usersPager.js';

const router = express.Router();

const PAGE_SIZE = 6; // max players per page
const LEVELS = ['beginner', 'intermediate', 'advanced'];

router.get('/', async (req, res) => {
  try {
    const prefix = String(req.query.prefix ?? '').trim();
    const category = String(req.query.category ?? '').trim().slice(0, 40);
    const level = LEVELS.includes(req.query.level) ? req.query.level : '';
    const country = /^[A-Z]{2}$/.test(req.query.country) ? req.query.country : '';
    const wanted = Number.parseInt(req.query.page, 10) || 0;

    // The search itself still goes through the Trie (not SQL ILIKE like events)
    let matches = null; // null = no search typed, keep everyone
    if (prefix !== '') {
      matches = usernameTrie.startsWith(prefix);
      if (matches.length === 0) {
        return res.json({ users: [], page: 0, totalPages: 0, total: 0, hasPrev: false, hasNext: false });
      }
    }

    // The level on the card and the level filter are the SAME value:
    //  - no category picked -> the player's highest skill level
    //  - category picked    -> the player's level in that category
    // so "beginner" only shows cards that say "beginner"
    const { rows } = await pool.query(
      `SELECT id, username, country, bio, skills,
              CASE lvl WHEN 3 THEN 'advanced' WHEN 2 THEN 'intermediate' WHEN 1 THEN 'beginner' END AS level
       FROM (
         SELECT u.id, u.username, u.country, u.bio,
                COALESCE(
                  array_agg(s.skill_name ORDER BY s.skill_name) FILTER (WHERE s.id IS NOT NULL),
                  '{}'
                ) AS skills,
                MAX(CASE us.skill_level
                      WHEN 'beginner' THEN 1
                      WHEN 'intermediate' THEN 2
                      WHEN 'advanced' THEN 3
                    END) FILTER (WHERE $2::text = '' OR s.skill_name = $2::text) AS lvl,
                BOOL_OR(s.skill_name = $2::text) AS has_category
         FROM users u
         LEFT JOIN user_skills us ON us.user_id = u.id
         LEFT JOIN skills s ON s.id = us.skill_id
         WHERE ($1::text = '' OR u.country = $1::text)
           AND ($4::text[] IS NULL OR LOWER(u.username) = ANY($4::text[]))
         GROUP BY u.id
       ) p
       WHERE ($2::text = '' OR has_category)
         AND ($3::text = '' OR lvl = CASE $3::text WHEN 'beginner' THEN 1 WHEN 'intermediate' THEN 2 WHEN 'advanced' THEN 3 END)
       ORDER BY username`,
      [country, category, level, matches]
    );

    const list = buildUserList(rows);
    const totalPages = Math.ceil(list.size / PAGE_SIZE);
    const index = Math.min(Math.max(wanted, 0), Math.max(totalPages - 1, 0));
    const { items, hasPrev, hasNext } = getPage(list, index, PAGE_SIZE);

    res.json({ users: items, page: index, totalPages, total: list.size, hasPrev, hasNext });
  } catch (err) {
    console.error('GET /api/users failed:', err);
    res.status(500).json({ error: 'Could not load players' });
  }
});

export default router;
