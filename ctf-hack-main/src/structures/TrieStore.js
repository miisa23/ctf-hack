import {pool} from '../db.js';
import {Trie} from './Trie.js';

export const usernameTrie = new Trie();
export const skillTrie = new Trie();

export async function loadTries() {
    const users = await pool.query('SELECT username FROM users');
    for(const row of users.rows){
        usernameTrie.insert(row.username);
    }

    const skills = await pool.query('SELECT skill_name FROM skills');
    for(const row of skills.rows){
        skillTrie.insert(row.skill_name);
    }
    console.log(`Tries loaded: ${usernameTrie.size} usernames, ${skillTrie.size} skills`);
}