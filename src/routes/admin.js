import {Router} from 'express';
import {pool} from '../db.js';

const router = Router();
const count = async (sql) => Number((await pool.query(sql)).rows[0].count);

router.get('/summary', async (req, res) => {
    res.json({
        users: await count('SELECT COUNT(*) FROM users'),
        approved: await count("SELECT COUNT(*) FROM events WHERE approval_status = 'approved'"),
        pending: await count("SELECT COUNT(*) FROM events WHERE approval_status = 'pending'"),
        skills: await count('SELECT COUNT(*) FROM skills'),
    });
});

router.get('/pending-events', async (req, res) => {
    // LEFT JOIN: events without an organizer account still show up
    const {rows} = await pool.query(
        `SELECT e.id, e.title, COALESCE(u.username, e.host_name) AS organizer,
                e.format, e.starts_at, e.ends_at
         FROM events e LEFT JOIN users u ON u.id = e.organizer_id
         WHERE e.approval_status = 'pending'
         ORDER BY e.starts_at`
    );
    res.json(rows);
});

// approve or reject: POST /api/admin/events/5/approve
router.post('/events/:id/:decision', async (req, res) => {
    const status = {approve: 'approved', reject: 'rejected'}[req.params.decision];
    if (!status) return res.status(400).json({error: 'Bad decision'});
    // approved_by records which admin made the decision (your table has this column)
    await pool.query(
        'UPDATE events SET approval_status = $1, approved_by = $2 WHERE id = $3',
        [status, req.session.userId, req.params.id]
    );
    res.json({ok: true});
});

// skills (the "categories" panel)
router.get('/skills', async (req, res) => {
    // "AS name" so the frontend can keep using s.name
    const {rows} = await pool.query('SELECT id, skill_name AS name FROM skills ORDER BY skill_name');
    res.json(rows);
});

router.post('/skills', async (req, res) => {
    const name = (req.body.name || '').trim().toLowerCase();
    if (!name) return res.status(400).json({error: 'Name required'});
    try {
        await pool.query('INSERT INTO skills (skill_name) VALUES ($1)', [name]);
        res.json({ok: true});
    } catch (err) {
        console.error(err); // the real reason shows in the terminal
        res.status(400).json({error: 'Could not add category (already exists?)'});
    }
});

router.delete('/skills/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM skills WHERE id = $1', [req.params.id]);
        res.json({ok: true});
    } catch (err) {
        console.error(err);
        res.status(400).json({error: 'Could not delete (users may still have this skill)'});
    }
});

// accounts with optional ?q= search
router.get('/users', async (req, res) => {
    const {rows} = await pool.query(
        `SELECT id, username, country, role FROM users
         WHERE username ILIKE $1 ORDER BY id DESC LIMIT 50`,
        [`%${req.query.q || ''}%`]
    );
    res.json(rows);
});

router.post('/users/:id/make-admin', async (req, res) => {
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [req.params.id]);
    res.json({ok: true});
});

router.delete('/users/:id', async (req, res) => {
    if (Number(req.params.id) === req.session.userId)
        return res.status(400).json({error: "You can't delete yourself"});
    try {
        await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
        res.json({ok: true});
    } catch (err) {
        console.error(err);
        res.status(400).json({error: 'Could not delete this user'});
    }
});

export default router;