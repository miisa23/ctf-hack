import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sql = await fs.readFile(path.join(__dirname, '../db/schema.sql'), 'utf8');

await pool.query(sql);
console.log('Database initialized');
await pool.end();