import express from 'express';
import {pool} from '../db.js';
import { usernameTrie, skillTrie } from '../structures/TrieStore.js';

const router = express.Router();

router.get('/users', async (req, res) => {
    const prefix = String(req.query.prefix ?? '').trim();



    const matches = usernameTrie.startsWith(prefix, 50);
    if(matches.length === 0) return res.json([]);

    try{
        const result = await pool.query(
            'SELECT id, username FROM users WHERE LOWER(username) = ANY($1) ORDER BY username',
            [matches]
        );
        res.json(result.rows);
    } catch(err){
        console.error('User search failed:', err);
        res.status(500).json({error:'Search failed'});
    }
});

router.get('/skills', (req, res) => {
    const prefix = String(req.query.prefix ?? '').trim();
    if(prefix === '') return res.json([]);
    res.json(skillTrie.startsWith(prefix, 15));
});

export default router;