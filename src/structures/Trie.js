class TrieNode{
    constructor(){
        this.children = new Map();
        this.isEnd = false;
    }
}

export class Trie{
    constructor() {
        this.root = new TrieNode();
        this.size = 0;
    }

    static normalize(text) {
        return String(text).trim().toLowerCase();
    }

    insert(word) {
        const w = Trie.normalize(word);
        if (w === '') return false;

        let node = this.root;
        for(const ch of w) {
            if(!node.children.has(ch)){
                node.children.set(ch, new TrieNode());
            }
            node = node.children.get(ch);
        }
        if(node.isEnd) return false;
        node.isEnd = true;
        this.size++;
        return true;
    }
    _findNode(text){
        let node = this.root;
        for(const ch of text){
            node = node.children.get(ch);
            if(!node) return null;
        }
        return node;
    }

    search(word){
        const w = Trie.normalize(word);
        if(w === '') return false;
        const node = this._findNode(w);
        return node !== null && node.isEnd;
    }

    startsWith(prefix, limit = Infinity){
        const p = Trie.normalize(prefix);
        const node = this._findNode(p);
        if(!node) return [];

        const results = [];
        this._collect(node, p, results, limit);
        return results;
    }

    _collect(node, path, results, limit){
        if(results.length >= limit) return;
        if(node.isEnd) results.push(path);

        const letters = [...node.children.keys()].sort();
        for(const ch of letters){
            if(results.length >= limit) return;
            this._collect(node.children.get(ch), path + ch, results, limit);
        }
    }
    delete(word){
        const w = Trie.normalize(word);
        if(w === '') return false;

        const steps = [];
        let node = this.root;
        for(const ch of w){
            const next = node.children.get(ch);
            if(!next) return false;
            steps.push([node, ch]);
            node = next;
        }
        if(!node.isEnd) return false;

        node.isEnd = false;
        this.size--;

        for(let i = steps.length - 1; i >= 0; i--){
            const [parent, ch] = steps[i];
            const child = parent.children.get(ch);
            if(child.isEnd || child.children.size > 0) break;
            parent.children.delete(ch);
        }
        return true;
    }
}
