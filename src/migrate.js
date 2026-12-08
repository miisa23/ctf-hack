// Applies every db/migrations/*.sql file in name order (each one is safe to re-run).
// Unlike db:init, this keeps the data that is already in the database.
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(__dirname, '../db/migrations');

const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
for (const file of files) {
  await pool.query(await fs.readFile(path.join(dir, file), 'utf8'));
  console.log(`applied ${file}`);
}
await pool.end();
