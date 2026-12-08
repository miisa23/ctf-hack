import { pool } from '../db.js';

// Asks the DATABASE for the role on every request.
// We don't trust anything the browser sends, only the session id.
async function isAdmin(req) {
  if (!req.session.userId) return false; // adjust to how auth.js stores the login
  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [req.session.userId]);
  return rows.length > 0 && rows[0].role === 'admin';
}

// For /api/admin/* : answer with JSON errors
export async function requireAdmin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Please log in' });
  if (!(await isAdmin(req))) return res.status(403).json({ error: 'Admins only' });
  next();
}

// For the admin.html page itself: send non-admins to the login page
export async function requireAdminPage(req, res, next) {
  if (!(await isAdmin(req))) return res.redirect('/pages/login.html');
  next();
}