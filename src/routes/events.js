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

// true only for real http(s) links, like https://example.com/ctf
function isValidUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

// POST /api/events -> a logged-in user submits a new event.
// It is saved with approval_status = 'pending' (the default in schema.sql),
// so it only shows up in the GET above after an admin approves it.
router.post('/', async (req, res) => {
  const userId = req.session.userId; // same session key as auth.js
  if (!userId) {
    return res.status(401).json({ status: 'error', message: 'Not logged in.' });
  }

  // 1. Clean and check the input
  const title = String(req.body.title || '').trim();
  const hostName = String(req.body.hostName || '').trim();
  const description = String(req.body.description || '').trim();
  const officialUrl = String(req.body.officialUrl || '').trim();
  const format = req.body.format;
  const startsAt = new Date(req.body.startsAt);
  const endsAt = new Date(req.body.endsAt);

  if (title === '' || title.length > 150) {
    return res.status(400).json({ status: 'error', message: 'Title is required (max 150 characters).' });
  }
  if (hostName.length > 150) {
    return res.status(400).json({ status: 'error', message: 'Organization is too long (max 150 characters).' });
  }
  if (!FORMATS.includes(format)) {
    return res.status(400).json({ status: 'error', message: 'Choose a valid format.' });
  }
  if (!isValidUrl(officialUrl)) {
    return res.status(400).json({ status: 'error', message: 'Official URL must start with http:// or https://' });
  }
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return res.status(400).json({ status: 'error', message: 'Start and end dates are required.' });
  }
  if (endsAt <= startsAt) {
    return res.status(400).json({ status: 'error', message: 'The end must be after the start.' });
  }

  // 2. Save it (approval_status is not listed, so it gets the default 'pending')
  try {
    await pool.query(
      `INSERT INTO events
         (title, host_name, format, e_description, official_url, starts_at, ends_at, organizer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [title, hostName || null, format, description || null, officialUrl, startsAt, endsAt, userId]
    );

    res.status(201).json({
      status: 'submitted',
      message: 'Event sent. It will appear after an admin approves it.',
    });
  } catch (err) {
    console.error('POST /api/events failed:', err);
    res.status(500).json({ status: 'error', message: 'Could not submit event.' });
  }
});

export default router;