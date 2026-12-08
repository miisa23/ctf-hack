import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from './db.js'; // adjust to match how db.js exports

// Hash the password exactly like auth.js does, so normal login works
const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 10);

await pool.query(
  `INSERT INTO users (username, email, password_hash, role)
  VALUES ('admin', 'admin@ctfhack.local', $1, 'admin')`,
  [hash]
);
console.log('Admin created');
await pool.end();