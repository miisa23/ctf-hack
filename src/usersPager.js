import { DoublyLinkedList } from './structures/DoublyLinkedList.js';

// 1 node = 1 player (same idea as buildEventList in eventsPager.js)
export function buildUserList(users) {
  const list = new DoublyLinkedList();
  users.forEach((user) => list.append(user));
  return list;
}

// getPage does not care what is inside the nodes, so players reuse the events one
export { getPage } from './eventsPager.js';
