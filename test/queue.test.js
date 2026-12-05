import { test } from 'node:test';
import assert from 'node:assert/strict';
import Queue from '../src/structures/Queue.js';

test('empty queue', () => {
  const q = new Queue();
  assert.equal(q.isEmpty(), true);
  assert.equal(q.size, 0);
  assert.equal(q.peek(), undefined);
  assert.equal(q.dequeue(), undefined);
  assert.deepEqual(q.toArray(), []);
});

test('single element', () => {
  const q = new Queue();
  q.enqueue('a');
  assert.equal(q.peek(), 'a');
  assert.equal(q.size, 1);
  assert.equal(q.dequeue(), 'a');
  assert.equal(q.isEmpty(), true);

  //tail must have been reset, so the queue still qorks afterwards
  q.enqueue('b');
  assert.deepEqual(q.toArray(), ['b']);
});

test('FIFO order', () => {
  const q = new Queue();
  [1, 2, 3].forEach(x => q.enqueue(x));
  assert.equal(q.dequeue(), 1);
  assert.equal(q.dequeue(), 2);
  assert.equal(q.dequeue(), 3);
});

test('remove head, middlem tail and missing', () => {
  const q = new Queue();
  [1, 2, 3, 4, 5].forEach((x) => q.enqueue(x));
  assert.equal(q.remove((x) => x === 1), 1);
  assert.equal(q.remove((x) => x === 3), 3);
  assert.equal(q.remove((x) => x === 5), 5);
  assert.equal(q.remove((x) => x === 99), undefined);
  assert.deepEqual(q.toArray(), [2, 4]);

  //tail must have been reset, so the queue still qorks afterwards
  q.enqueue(6);
  assert.deepEqual(q.toArray(), [2, 4, 6]);
});

test('has() finds duplicate join requests', () => {
  const q = new Queue();
  q.enqueue({userId: 7, teamId: 1});
  assert.equal(q.has((r) => r.userId === 7), true);
  assert.equal(q.has((r) => r.userId === 8), false);
});

test('matches a native array over many random operations', () => {
  const q = new Queue();
  const arr = [];

  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) % 214783648) / 214783648;

  for(let i = 0; i < 100000; i++){
    if(rand() < 0.6) {
      q.enqueue(i);
      arr.push(i);
    } else {
      assert.equal(q.dequeue(), arr.shift());
    }
    assert.equal(q.size, arr.length);
  }
  assert.deepEqual(q.toArray(), arr);
});