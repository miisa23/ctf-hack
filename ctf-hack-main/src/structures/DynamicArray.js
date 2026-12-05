'use strict';

/**
 * DynamicArray — a resizable array built on top of a fixed-size backing store.
 *
 * Complexity:
 *   get / set          O(1)
 *   push / pop         O(1) amortized
 *   insert / removeAt  O(n)
 *   indexOf            O(n)
 *   resize             O(n), but happens rarely (capacity doubles / halves)
 */
class DynamicArray {
  static #MIN_CAPACITY = 4;

  #data;
  #size = 0;

  constructor(initialCapacity = DynamicArray.#MIN_CAPACITY) {
    if (!Number.isInteger(initialCapacity) || initialCapacity < 1) {
      throw new RangeError('initialCapacity must be a positive integer');
    }
    this.#data = new Array(initialCapacity);
  }

  /** Number of elements currently stored. */
  get length() {
    return this.#size;
  }

  /** Size of the underlying backing store. */
  get capacity() {
    return this.#data.length;
  }

  isEmpty() {
    return this.#size === 0;
  }

  #checkIndex(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.#size) {
      throw new RangeError(`Index ${index} out of bounds (length ${this.#size})`);
    }
  }

  #resize(newCapacity) {
    const newData = new Array(newCapacity);
    for (let i = 0; i < this.#size; i++) {
      newData[i] = this.#data[i];
    }
    this.#data = newData;
  }

  get(index) {
    this.#checkIndex(index);
    return this.#data[index];
  }

  set(index, value) {
    this.#checkIndex(index);
    this.#data[index] = value;
  }

  /** Append a value at the end. Doubles the capacity when full. */
  push(value) {
    if (this.#size === this.#data.length) {
      this.#resize(this.#data.length * 2);
    }
    this.#data[this.#size++] = value;
    return this.#size;
  }

  /** Remove and return the last element. Halves the capacity when 1/4 full. */
  pop() {
    if (this.#size === 0) {
      throw new RangeError('pop from empty array');
    }
    const value = this.#data[--this.#size];
    this.#data[this.#size] = undefined; // let GC reclaim the reference
    this.#maybeShrink();
    return value;
  }

  /** Insert a value at index (0..length), shifting later elements right. */
  insert(index, value) {
    if (!Number.isInteger(index) || index < 0 || index > this.#size) {
      throw new RangeError(`Index ${index} out of bounds (length ${this.#size})`);
    }
    if (this.#size === this.#data.length) {
      this.#resize(this.#data.length * 2);
    }
    for (let i = this.#size; i > index; i--) {
      this.#data[i] = this.#data[i - 1];
    }
    this.#data[index] = value;
    this.#size++;
  }

  /** Remove and return the element at index, shifting later elements left. */
  removeAt(index) {
    this.#checkIndex(index);
    const value = this.#data[index];
    for (let i = index; i < this.#size - 1; i++) {
      this.#data[i] = this.#data[i + 1];
    }
    this.#data[--this.#size] = undefined;
    this.#maybeShrink();
    return value;
  }

  /** Index of the first occurrence of value, or -1. */
  indexOf(value) {
    for (let i = 0; i < this.#size; i++) {
      if (this.#data[i] === value) return i;
    }
    return -1;
  }

  includes(value) {
    return this.indexOf(value) !== -1;
  }

  clear() {
    this.#data = new Array(DynamicArray.#MIN_CAPACITY);
    this.#size = 0;
  }

  #maybeShrink() {
    const cap = this.#data.length;
    if (cap > DynamicArray.#MIN_CAPACITY && this.#size <= cap / 4) {
      this.#resize(Math.max(DynamicArray.#MIN_CAPACITY, Math.floor(cap / 2)));
    }
  }

  toArray() {
    return this.#data.slice(0, this.#size);
  }

  *[Symbol.iterator]() {
    for (let i = 0; i < this.#size; i++) {
      yield this.#data[i];
    }
  }

  toString() {
    return `[${this.toArray().join(', ')}]`;
  }
}

export default DynamicArray;
