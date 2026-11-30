import express from 'express';
import { pool } from '../db.js';// copie ici la MÊME ligne d'import de la db que dans auth.js
import { buildEventList, getPage } from '../eventsPager.js';

const router = express.Router();

const PAGE_SIZE = 6; //  max events per page
const FORMATS = ['jeopardy', 'attack-defense', 'mixed'];

router.get('/', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 100);
    const qPattern = q.replace(/[\\%_]/g, '\\$&');
    const format = FORMATS.includes(req.query.format) ? req.query.format : '';
    const wanted = Number.parseInt(req.query.page, 10) || 0;

    const { rows } = await pool.query(
      `SELECT id, title, host_name, format, e_description, official_url, starts_at, ends_at
       FROM events
       WHERE approval_status = 'approved'
         AND ends_at > NOW()
         AND ($1::text = '' OR title ILIKE '%' || $1::text || '%')
         AND ($2::text = '' OR format = $2::text)
       ORDER BY starts_at`,
      [qPattern, format]
    );

    const list = buildEventList(rows);
    const totalPages = Math.ceil(list.size / PAGE_SIZE);
    const index = Math.min(Math.max(wanted, 0), Math.max(totalPages - 1, 0));
    const { items, hasPrev, hasNext } = getPage(list, index, PAGE_SIZE);

    res.json({ events: items, page: index, totalPages, hasPrev, hasNext });
  } catch (err) {
    console.error('GET /api/events failed:', err);
    res.status(500).json({ error: 'Could not load events' });
  }
});

export default router;