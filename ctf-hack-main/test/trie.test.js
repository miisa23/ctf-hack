import {test} from 'node:test';
import assert from 'node:assert/strict';
import { Trie } from '../src/structures/Trie.js';

test('empty trie: nothing found, prefix search returns []', () => {
    const t = new Trie();
    assert.equal(t.size, 0);
    assert.equal(t.search('miss'), false);
    assert.deepEqual(t.startsWith('m'), []);
    assert.deepEqual(t.startsWith(''), []);
});

test('single element', () => {
    const t = new Trie();
    assert.equal(t.insert('miss'), true);
    assert.equal(t.size, 1);
    assert.equal(t.search('miss'), true);
    assert.deepEqual(t.startsWith('mi'), ['miss']);
});

test('insert ignores diplicates and size does not grow', () => {
    const t = new Trie();
    assert.equal(t.insert('miss'), true);
    assert.equal(t.insert('miss'), false);
    assert.equal(t.size, 1);
})