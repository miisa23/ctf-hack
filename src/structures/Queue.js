class Node {
  constructor(value) {
    this.value = value;
    this.next = null;
  }
}

export default class Queue {
  constructor(){
    this.head = null;
    this.tail = null;
    this.count = 0;
    }
  
  
  enqueue(value){
    const node = new Node(value);
  
    if(this.tail === null){
      this.head = node;
      this.tail = node;
    } else{
      this.tail.next = node;
      this.tail = node;
    }
    this.count++;
  }
  
  //remove and return the value at front. returns undefined if empty O(1)
  dequeue(){
    if(this.head === null) return undefined;
    
    const value = this.head.value;
    this.head = this.head.next; //moving front pointer forward
  
    if(this.head === null){
      //we just removed the last element so the back must reset too
      this.tail = null;
    }
  
    this.count--;
    return value;
  }
  
  
  peek(){
    return this.head === null ? undefined : this.head.value;
  }
  
  isEmpty(){
    return this.count === 0;
  }
  
  get size(){
    return this.count;
  }
  
  remove(matchMn){
    let prev = null;
    let current = this.head;
  
    while(current !== null){
      if(matchMn(current.value)){
        if(prev === null){
          this.head = current.next;
        } else {
          prev.next = current.next;
        }
        if(current === this.tail){
          this.tail = prev;
        }
        this.count--;
        return current.value;
      }
      prev = current;
      current = current.next;
    }
  
    return undefined;
  }
  
  has(matchMn){
    let current = this.head;
    while(current !== null){
      if(matchMn(current.value)) return true;
      current = current.next;
    }
    return false;
  }
  
  toArray(){
    const result = [];
    let current = this.head;
    while(current !== null){
      result.push(current.value);
      current = current.next;
    }
    return result;
  }

  clear(){
    this.head = null;
    this.tail = null;
    this.count = 0;
  }
}