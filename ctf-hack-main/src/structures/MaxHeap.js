export class MaxHeap {
  #data = [];
  #compare;

  constructor(compare = (a, b) => (a > b ? 1 : a < b ? -1 : 0)) {
    if (typeof compare !== 'function') {
      throw new TypeError('compare must be a function');
    }
    this.#compare = compare;
  }

  /** Build a heap from an iterable in O(n). */
  static from(iterable, compare) {
    const heap = new MaxHeap(compare);
    heap.#data = [...iterable];
    for (let i = (heap.#data.length >> 1) - 1; i >= 0; i--) {
      heap.#siftDown(i);
    }
    return heap;
  }

  /** Number of elements in the heap. */
  get size() {
    return this.#data.length;
  }

  isEmpty() {
    return this.#data.length === 0;
  }

  /** Largest element without removing it (undefined if empty). */
  peek() {
    return this.#data[0];
  }

  /** Add a value. */
  push(value) {
    this.#data.push(value);
    this.#siftUp(this.#data.length - 1);
    return this;
  }

  /** Remove and return the largest element (undefined if empty). */
  pop() {
    const data = this.#data;
    if (data.length === 0) return undefined;

    const top = data[0];
    const last = data.pop();
    if (data.length > 0) {
      data[0] = last;
      this.#siftDown(0);
    }
    return top;
  }

  /** Pop the top and push a new value in one O(log n) step. */
  replace(value) {
    if (this.#data.length === 0) {
      this.#data.push(value);
      return undefined;
    }
    const top = this.#data[0];
    this.#data[0] = value;
    this.#siftDown(0);
    return top;
  }

  clear() {
    this.#data = [];
  }

  /** Copy of the internal array (heap order, not sorted). */
  toArray() {
    return [...this.#data];
  }

  /** All elements, largest first. Does not modify the heap. */
  toSortedArray() {
    const copy = MaxHeap.from(this.#data, this.#compare);
    const out = [];
    while (!copy.isEmpty()) out.push(copy.pop());
    return out;
  }

  /** Iterates in heap order (not sorted). */
  [Symbol.iterator]() {
    return this.#data[Symbol.iterator]();
  }

  // ---- internals ----

  #greater(i, j) {
    return this.#compare(this.#data[i], this.#data[j]) > 0;
  }

  #swap(i, j) {
    const d = this.#data;
    [d[i], d[j]] = [d[j], d[i]];
  }

  #siftUp(i) {
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.#greater(i, parent)) break;
      this.#swap(i, parent);
      i = parent;
    }
  }

  #siftDown(i) {
    const n = this.#data.length;
    while (true) {
      const left = 2 * i + 1;
      const right = left + 1;
      let largest = i;

      if (left < n && this.#greater(left, largest)) largest = left;
      if (right < n && this.#greater(right, largest)) largest = right;
      if (largest === i) break;

      this.#swap(i, largest);
      i = largest;
    }
  }
}

export default MaxHeap;

import MaxHeap from './structures/MaxHeap.js';

const h = new MaxHeap();
h.push(5).push(1).push(9);
h.peek();  // 9
h.pop();   // 9
h.pop();   // 5

// With objects (e.g. a leaderboard by score):
const board = new MaxHeap((a, b) => a.score - b.score);
board.push({ name: 'alice', score: 50 }).push({ name: 'bob', score: 80 });
board.pop().name; // 'bob'

// Build from an existing array in O(n):
const h2 = MaxHeap.from([3, 8, 2, 7]);