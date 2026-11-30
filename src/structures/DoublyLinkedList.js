class ListNode {
  constructor(data) {
    this.data = data; // here: one event
    this.prev = null; // previous node
    this.next = null; // next node
  }
}

class DoublyLinkedList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
  }

  // Add at the end
  append(data) {
    const node = new ListNode(data);
    if (this.tail === null) {
      this.head = node;
      this.tail = node;
    } else {
      node.prev = this.tail;
      this.tail.next = node;
      this.tail = node;
    }
    this.size++;
    return node;
  }

  // Add at the start
  prepend(data) {
    const node = new ListNode(data);
    if (this.head === null) {
      this.head = node;
      this.tail = node;
    } else {
      node.next = this.head;
      this.head.prev = node;
      this.head = node;
    }
    this.size++;
    return node;
  }

  // Get the node at a position, starting from the closest end
  getAt(index) {
    if (!Number.isInteger(index) || index < 0 || index >= this.size) return null;

    let current;
    if (index <= this.size / 2) {
      current = this.head;
      for (let i = 0; i < index; i++) current = current.next;
    } else {
      current = this.tail;
      for (let i = this.size - 1; i > index; i--) current = current.prev;
    }
    return current;
  }

  // Unlink a node
  remove(node) {
    if (node.prev) node.prev.next = node.next;
    else this.head = node.next;

    if (node.next) node.next.prev = node.prev;
    else this.tail = node.prev;

    node.prev = null;
    node.next = null;
    this.size--;
  }

  // Only useful to print or test the list
  toArray() {
    const result = [];
    for (let current = this.head; current !== null; current = current.next) {
      result.push(current.data);
    }
    return result;
  }
}

export default DoublyLinkedList;
export { DoublyLinkedList, ListNode };