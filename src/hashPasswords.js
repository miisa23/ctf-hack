// One-off fix: users inserted by hand have a plaintext password in password_hash.
// Login uses bcrypt.compare, which only works against bcrypt hashes, so those users can't log in.
// This replaces every non-bcrypt value with its bcrypt hash (the password itself stays the same).
import bcrypt from 'bcryptjs';
import { pool } from './db.js';

const { rows } = await pool.query(
  "SELECT id, username, password_hash FROM users WHERE password_hash !~ '^\\$2[aby]\\$'"
);

for (const user of rows) {
  const hash = await bcrypt.hash(user.password_hash, 10);
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hash, user.id]);
  console.log(`hashed password for ${user.username}`);
}

console.log(`Done: ${rows.length} user(s) updated`);
await pool.end();
