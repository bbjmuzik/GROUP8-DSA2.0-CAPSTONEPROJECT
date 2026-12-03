// First-in-first-out queue built as a singly linked list.
// enqueue, dequeue, peek and size are all O(1).
// (Array.shift() is O(n): it moves every remaining item.)
class QueueNode {
  value;
  next = null;
  constructor(value) {
    this.value = value;
  }
}

export class Queue {
  #head = null;
  #tail = null;
  #size = 0;

  enqueue(value) {
    const node = new QueueNode(value);
    if (this.#tail === null) {
      this.#head = node;
      this.#tail = node;
    } else {
      this.#tail.next = node;
      this.#tail = node;
    }
    this.#size++;
  }

  dequeue() {
    if (this.#head === null) return undefined;
    const node = this.#head;
    this.#head = node.next;
    if (this.#head === null) this.#tail = null;
    this.#size--;
    return node.value;
  }

  peek() {
    return this.#head === null ? undefined : this.#head.value;
  }

  get size() {
    return this.#size;
  }
}
