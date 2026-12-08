import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.js';


import session from 'express-session';
import authRoutes from './routes/auth.js';
import eventsRouter from './routes/events.js';
import registrationRoutes from './routes/registration_t.js';
import leaderboardRoutes from './routes/leaderboard_t.js';

import searchRoutes from './routes/search.js';
import usersRoutes from './routes/users.js';
import {loadTries} from './structures/TrieStore.js';
import teamsRoutes from './routes/teams_t.js';
import requestsRoutes from './routes/requests_t.js';
import meRoutes from './routes/me_t.js';
import meProfileRoutes from './routes/me-profile.js';
import meTeamsRoutes from './routes/me-teams.js';

import { requireAdmin, requireAdminPage } from './middleware/requireAdmin.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// without a secret express-session fails every request with 500, so stop early with a clear message
if (!process.env.SESSION_SECRET) {
  console.error('SESSION_SECRET is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {httpOnly: true}
}));


app.use('/api/auth', authRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/events', eventsRouter);
app.get(['/admin.html', '/pages/admin.html'], requireAdminPage, (req, res) =>
  res.sendFile(path.join(__dirname, '../pages/admin.html'))
);
app.use('/api/admin', requireAdmin, adminRoutes);
app.use(express.static(path.join(__dirname, '../pages')));
app.use('/api/events', registrationRoutes);
app.use('/api/events', eventsRouter);
app.use('/api/teams', teamsRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/me', meProfileRoutes);
app.use('/api/me', meTeamsRoutes);



app.use('/scripts', express.static(path.join(__dirname, '../scripts')));
app.use('/pages', express.static(path.join(__dirname, '../pages')));
app.use('/styles', express.static(path.join(__dirname, '../styles')));



app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ ok: true, time: result.rows[0].now });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Database connection failed' });
  }
});
app.get('/api/events', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, title, host_name, format, e_description, official_url,
            starts_at, ends_at,
            CASE
              WHEN ends_at < NOW() THEN 'finished'
              WHEN starts_at <= NOW() THEN 'active'
              ELSE 'upcoming'
            END AS e_status
     FROM events
     WHERE approval_status = 'approved'
     ORDER BY starts_at;`
  );
  res.json(rows);
});

const PORT = process.env.PORT || 3000;
await loadTries();
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));