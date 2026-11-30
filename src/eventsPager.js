import { DoublyLinkedList } from './structures/DoublyLinkedList.js';

// 1 node = 1 event
export function buildEventList(events) {
  const list = new DoublyLinkedList();
  events.forEach((event) => list.append(event));
  return list;
}

// At most pageSize events per page
export function getPage(list, pageIndex, pageSize) {
  const first = list.getAt(pageIndex * pageSize);

  const items = [];
  let last = null;
  for (let node = first; node !== null && items.length < pageSize; node = node.next) {
    items.push(node.data);
    last = node;
  }

  return {
    items,
    hasPrev: Boolean(first && first.prev),
    hasNext: Boolean(last && last.next),
  };
}