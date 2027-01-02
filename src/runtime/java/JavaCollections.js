/**************************************************************************************************************
 * JavaScript counterparts of the Java collections used by the query engine. They compare by value(equals and
 * hashCode) instead of by reference, and they keep the order of the Java classes, as the order is visible in
 * query results.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { EmptyStackException, IndexOutOfBoundsException, NoSuchElementException } from "./JavaExceptions.js";
import { JavaUtils } from "./JavaUtils.js";

//#############################################################################################################
// Base Class
//#############################################################################################################
class JavaCollection {

	isEmpty() { return this.size() === 0; }
	toArray() { return [...this]; }
	stream() { return this.toArray(); }

	addAll(elements) {
		let isChanged = false;
		// copy first, as someone could add a collection to itself
		for(const element of [...elements]) { isChanged = (this.add(element) !== false) || isChanged; }
		return isChanged;
	}

	containsAll(elements) {
		for(const element of elements) { if(!this.contains(element)) { return false; } }
		return true;
	}

	removeAll(elements) {
		let isChanged = false;
		for(const element of [...elements]) { isChanged = this.remove(element) || isChanged; }
		return isChanged;
	}

	forEach(consumer) { for(const element of this) { consumer(element); } }

	iterator() {
		const elements = this.toArray();
		let index = 0;
		return {
			  hasNext: () => index < elements.length
			, next: () => {
				if(index >= elements.length) { throw new NoSuchElementException(); }
				return elements[index++];
			}
		};
	}

	toString() {
		return "[" + this.toArray().map(element => String(element)).join(", ") + "]";
	}
}

//#############################################################################################################
// Lists
//#############################################################################################################
export class ArrayList extends JavaCollection {

	elements = [];

	constructor(initial) {
		super();
		// a number is the initial capacity in Java
		if(initial != null && typeof initial !== "number") { this.elements = [...initial]; }
	}

	/** Creates a list with the given elements. */
	static of(...elements) { return new ArrayList(elements); }

	[Symbol.iterator]() { return this.elements[Symbol.iterator](); }

	size() { return this.elements.length; }
	clear() { this.elements = []; }
	toArray() { return [...this.elements]; }

	checkIndex(index, length = this.elements.length) {
		if(!(index >= 0 && index < length)) {
			throw new IndexOutOfBoundsException("Index "+index+" out of bounds for length "+this.elements.length);
		}
	}

	get(index) {
		this.checkIndex(index);
		return this.elements[index];
	}

	set(index, element) {
		this.checkIndex(index);
		const previous = this.elements[index];
		this.elements[index] = element;
		return previous;
	}

	/** add(element) or add(index, element) */
	add(first, second) {
		if(arguments.length > 1) {
			this.checkIndex(first, this.elements.length + 1);
			this.elements.splice(first, 0, second);
			return true;
		}
		this.elements.push(first ?? null);
		return true;
	}

	addAll(elements) {
		const toAdd = [...elements];
		for(const element of toAdd) { this.elements.push(element); }
		return toAdd.length > 0;
	}

	/** Counterpart of remove(int) in Java: removes and returns the element at the index. */
	removeAt(index) {
		this.checkIndex(index);
		return this.elements.splice(index, 1)[0];
	}

	/** Counterpart of remove(Object) in Java: removes the first equal element, returns true if there was one. */
	remove(element) {
		const index = this.indexOf(element);
		if(index === -1) { return false; }
		this.elements.splice(index, 1);
		return true;
	}

	indexOf(element) { return this.elements.findIndex(current => JavaUtils.equals(element, current)); }
	contains(element) { return this.indexOf(element) !== -1; }
	replaceAll(operator) { this.elements = this.elements.map(element => operator(element)); }

	/** Sorts with the comparator, or by natural order if it is null. Keeps the order of equal elements. */
	sort(comparator) { this.elements.sort(comparator ?? JavaUtils.compare); }

	/** Returns a copy of the range. In Java it is a view, but nothing in the query engine writes to it. */
	subList(from, to) {
		if(from < 0) { throw new IndexOutOfBoundsException("fromIndex = "+from); }
		if(to > this.elements.length) { throw new IndexOutOfBoundsException("toIndex = "+to); }
		if(from > to) { throw new IndexOutOfBoundsException("fromIndex("+from+") > toIndex("+to+")"); }
		const result = new ArrayList();
		result.elements = this.elements.slice(from, to);
		return result;
	}

	equals(other) {
		if(this === other) { return true; }
		if(!(other instanceof ArrayList) || other.size() !== this.size()) { return false; }
		return this.elements.every((element, index) => JavaUtils.equals(element, other.elements[index]));
	}

	hashCode() {
		let hash = 1;
		for(const element of this.elements) { hash = (Math.imul(31, hash) + JavaUtils.hashCode(element)) | 0; }
		return hash;
	}
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class Stack extends ArrayList {

	push(element) { this.elements.push(element); return element; }

	pop() {
		if(this.elements.length === 0) { throw new EmptyStackException(); }
		return this.elements.pop();
	}

	peek() {
		if(this.elements.length === 0) { throw new EmptyStackException(); }
		return this.elements[this.elements.length - 1];
	}
}

//#############################################################################################################
// Queues
//#############################################################################################################
export class LinkedBlockingQueue extends JavaCollection {

	elements = [];
	head = 0;

	constructor(initial) {
		super();
		if(initial != null && typeof initial !== "number") { this.addAll(initial); }
	}

	*[Symbol.iterator]() {
		for(let i = this.head; i < this.elements.length; i++) { yield this.elements[i]; }
	}

	size() { return this.elements.length - this.head; }
	clear() { this.elements = []; this.head = 0; }
	add(element) { this.elements.push(element); return true; }
	put(element) { this.elements.push(element); }
	offer(element) { return this.add(element); }
	peek() { return (this.size() > 0) ? this.elements[this.head] : null; }

	/** Removes and returns the first element, null if the queue is empty. */
	poll() {
		if(this.head >= this.elements.length) { return null; }
		const element = this.elements[this.head];
		this.elements[this.head++] = undefined;

		// give back the memory from time to time
		if(this.head > 1024 && this.head * 2 > this.elements.length) {
			this.elements = this.elements.slice(this.head);
			this.head = 0;
		}
		return element;
	}

	contains(element) {
		for(const current of this) { if(JavaUtils.equals(element, current)) { return true; } }
		return false;
	}

	remove(element) {
		for(let i = this.head; i < this.elements.length; i++) {
			if(JavaUtils.equals(element, this.elements[i])) { this.elements.splice(i, 1); return true; }
		}
		return false;
	}
}

/**************************************************************************************************************
 * Queue with a maximum size. Adding to a full queue removes the first element. (Google Guava)
 **************************************************************************************************************/
export class EvictingQueue extends LinkedBlockingQueue {

	maxSize = 0;

	static create(maxSize) {
		const queue = new EvictingQueue();
		queue.maxSize = maxSize;
		return queue;
	}

	add(element) {
		if(this.maxSize === 0) { return true; }
		if(this.size() === this.maxSize) { this.poll(); }
		return super.add(element);
	}
}

//#############################################################################################################
// Maps
//#############################################################################################################
class MapEntry {

	constructor(key, value) {
		this.key = key;
		this.value = value;
	}

	getKey() { return this.key; }
	getValue() { return this.value; }
	setValue(value) {
		const previous = this.value;
		this.value = value;
		return previous;
	}
	equals(other) { return other instanceof MapEntry && JavaUtils.equals(this.key, other.key) && JavaUtils.equals(this.value, other.value); }
	hashCode() { return JavaUtils.hashCode(this.key) ^ JavaUtils.hashCode(this.value); }
	toString() { return this.key+"="+this.value; }
}

/**************************************************************************************************************
 * Live view on the keys, values or entries of a map.
 **************************************************************************************************************/
class MapView extends JavaCollection {

	constructor(map, extract, contains) {
		super();
		this.map = map;
		this.extract = extract;
		this.containsElement = contains;
	}

	*[Symbol.iterator]() { for(const entry of this.map.entries()) { yield this.extract(entry); } }

	size() { return this.map.size(); }
	contains(element) { return this.containsElement(element); }

	remove(element) {
		for(const entry of this.map.entries()) {
			if(JavaUtils.equals(this.extract(entry), element)) { this.map.remove(entry.key); return true; }
		}
		return false;
	}

	equals(other) {
		return this === other
			|| (other instanceof JavaCollection && other.size() === this.size() && this.containsAll(other));
	}

	hashCode() {
		let hash = 0;
		for(const element of this) { hash = (hash + JavaUtils.hashCode(element)) | 0; }
		return hash;
	}
}

/**************************************************************************************************************
 * Map that keeps the order in which the keys have been added.
 **************************************************************************************************************/
export class LinkedHashMap {

	// key(or an object equal to it) >> entry
	entryByKey = new Map();
	// hash code >> list of objects used as key. Only used for objects which define their own equals()
	objectKeys = null;

	constructor(initial) {
		if(initial != null && typeof initial !== "number") { this.putAll(initial); }
	}

	/******************************************************************************************************
	 * Finds the key as it is stored in the map.
	 ******************************************************************************************************/
	normalizeKey(key, doRegister = false) {

		if(key === undefined) { return null; }
		if(key === null || typeof key !== "object" || typeof key.equals !== "function") { return key; }

		const hash = JavaUtils.hashCode(key);
		if(this.objectKeys == null) { this.objectKeys = new Map(); }
		const candidates = this.objectKeys.get(hash);
		const found = candidates?.find(candidate => JavaUtils.equals(key, candidate));
		if(found !== undefined) { return found; }

		if(doRegister) {
			if(candidates != null) { candidates.push(key); }
			else { this.objectKeys.set(hash, [key]); }
		}
		return key;
	}

	/** Returns the entries in the order of the map. */
	entries() { return this.entryByKey.values(); }

	size() { return this.entryByKey.size; }
	isEmpty() { return this.entryByKey.size === 0; }
	containsKey(key) { return this.entryByKey.has(this.normalizeKey(key)); }

	get(key) {
		const entry = this.entryByKey.get(this.normalizeKey(key));
		return (entry === undefined) ? null : entry.value;
	}

	getOrDefault(key, defaultValue) {
		const entry = this.entryByKey.get(this.normalizeKey(key));
		return (entry === undefined) ? defaultValue : entry.value;
	}

	put(key, value) {
		const normalized = this.normalizeKey(key, true);
		const entry = this.entryByKey.get(normalized);
		if(entry !== undefined) { return entry.setValue(value ?? null); }

		this.entryByKey.set(normalized, new MapEntry(normalized, value ?? null));
		return null;
	}

	putAll(map) { for(const entry of map.entrySet()) { this.put(entry.getKey(), entry.getValue()); } }

	remove(key) {
		const normalized = this.normalizeKey(key);
		const entry = this.entryByKey.get(normalized);
		if(entry === undefined) { return null; }

		this.entryByKey.delete(normalized);
		if(this.objectKeys != null && normalized !== null && typeof normalized === "object") {
			const candidates = this.objectKeys.get(JavaUtils.hashCode(normalized));
			const index = candidates?.indexOf(normalized) ?? -1;
			if(index !== -1) { candidates.splice(index, 1); }
		}
		return entry.value;
	}

	clear() {
		this.entryByKey.clear();
		this.objectKeys = null;
	}

	containsValue(value) {
		for(const entry of this.entries()) { if(JavaUtils.equals(entry.value, value)) { return true; } }
		return false;
	}

	keySet() { return new MapView(this, entry => entry.key, key => this.containsKey(key)); }
	values() { return new MapView(this, entry => entry.value, value => this.containsValue(value)); }
	entrySet() {
		return new MapView(this, entry => entry
			, other => this.containsKey(other.getKey()) && JavaUtils.equals(this.get(other.getKey()), other.getValue()));
	}

	forEach(consumer) { for(const entry of this.entries()) { consumer(entry.key, entry.value); } }

	equals(other) {
		if(this === other) { return true; }
		if(!(other instanceof LinkedHashMap) || other.size() !== this.size()) { return false; }
		for(const entry of this.entries()) {
			if(!other.containsKey(entry.key) || !JavaUtils.equals(entry.value, other.get(entry.key))) { return false; }
		}
		return true;
	}

	hashCode() { return this.entrySet().hashCode(); }

	toString() { return "{" + [...this.entries()].map(entry => entry.toString()).join(", ") + "}"; }
}

/**************************************************************************************************************
 * Map with the same order as java.util.HashMap: sorted by the position in the internal hash table.
 **************************************************************************************************************/
export class HashMap extends LinkedHashMap {

	tableSize = 16;
	orderedEntries = null;

	constructor(initial) {
		super();
		if(initial != null && typeof initial !== "number") {
			const needed = initial.size() / 0.75 + 1;
			while(this.tableSize < needed) { this.tableSize *= 2; }
			this.putAll(initial);
		}
	}

	put(key, value) {
		const sizeBefore = this.entryByKey.size;
		const previous = super.put(key, value);
		if(this.entryByKey.size !== sizeBefore) {
			this.orderedEntries = null;
			if(this.entryByKey.size > this.tableSize * 0.75) { this.tableSize *= 2; }
		}
		return previous;
	}

	remove(key) {
		this.orderedEntries = null;
		return super.remove(key);
	}

	clear() {
		this.orderedEntries = null;
		super.clear();
	}

	entries() {
		if(this.orderedEntries == null) {
			const mask = this.tableSize - 1;
			this.orderedEntries = [...this.entryByKey.values()]
				.map(entry => {
					const hash = JavaUtils.hashCode(entry.key);
					return { entry: entry, bucket: (hash ^ (hash >>> 16)) & mask };
				})
				.sort((a, b) => a.bucket - b.bucket)
				.map(item => item.entry);
		}
		return this.orderedEntries;
	}
}

/** Used for a few metadata only, keeps the order in which the keys have been added. */
export class Properties extends LinkedHashMap {}

/**************************************************************************************************************
 * Map sorted by its keys.
 **************************************************************************************************************/
export class TreeMap extends LinkedHashMap {

	comparator = null;
	orderedEntries = null;

	constructor(initial) {
		super();
		if(typeof initial === "function") { this.comparator = initial; }
		else if(initial != null) { this.putAll(initial); }
	}

	compareKeys(a, b) { return (this.comparator != null) ? this.comparator(a, b) : JavaUtils.compare(a, b); }

	/** Keys are the same if the comparison returns 0. */
	normalizeKey(key) {
		if(key == null && this.comparator == null) { return JavaUtils.compare(key, key); }
		if(this.comparator == null && typeof key !== "object") { return key; }
		for(const stored of this.entryByKey.keys()) {
			if(this.compareKeys(key, stored) === 0) { return stored; }
		}
		return key;
	}

	put(key, value) {
		const sizeBefore = this.entryByKey.size;
		const previous = super.put(key, value);
		if(this.entryByKey.size !== sizeBefore) { this.orderedEntries = null; }
		return previous;
	}

	remove(key) {
		this.orderedEntries = null;
		return super.remove(key);
	}

	clear() {
		this.orderedEntries = null;
		super.clear();
	}

	entries() {
		if(this.orderedEntries == null) {
			this.orderedEntries = [...this.entryByKey.values()].sort((a, b) => this.compareKeys(a.key, b.key));
		}
		return this.orderedEntries;
	}

	firstKey() { return this.edgeEntry(0).key; }
	lastKey() { return this.edgeEntry(this.size() - 1).key; }
	edgeEntry(index) {
		if(this.isEmpty()) { throw new NoSuchElementException(); }
		return this.entries()[index];
	}
}

//#############################################################################################################
// Sets
//#############################################################################################################
class MapBackedSet extends JavaCollection {

	map = null;

	constructor(map, initial) {
		super();
		this.map = map;
		if(initial != null && typeof initial !== "number" && typeof initial !== "function") { this.addAll(initial); }
	}

	*[Symbol.iterator]() { for(const entry of this.map.entries()) { yield entry.key; } }

	size() { return this.map.size(); }
	clear() { this.map.clear(); }
	contains(element) { return this.map.containsKey(element); }

	/** Returns true if the element is new. */
	add(element) {
		if(this.map.containsKey(element)) { return false; }
		this.map.put(element, true);
		return true;
	}

	remove(element) { return this.map.remove(element) != null; }

	equals(other) {
		return this === other
			|| (other instanceof JavaCollection && !(other instanceof ArrayList)
				&& other.size() === this.size() && this.containsAll(other));
	}

	hashCode() {
		let hash = 0;
		for(const element of this) { hash = (hash + JavaUtils.hashCode(element)) | 0; }
		return hash;
	}
}

/** Set that keeps the order in which the elements have been added. */
export class LinkedHashSet extends MapBackedSet {
	constructor(initial) { super(new LinkedHashMap(), initial); }
}

/** Set with the same order as java.util.HashSet. */
export class HashSet extends MapBackedSet {
	constructor(initial) {
		const map = new HashMap();
		if(initial != null && typeof initial !== "number") {
			const count = Array.isArray(initial) ? initial.length : initial.size();
			while(map.tableSize < count / 0.75 + 1) { map.tableSize *= 2; }
		}
		super(map, initial);
	}
}

/** Sorted set. Can be created with a comparator or with another collection. */
export class TreeSet extends MapBackedSet {
	constructor(initial) { super(new TreeMap((typeof initial === "function") ? initial : null), initial); }
	first() { return this.map.firstKey(); }
	last() { return this.map.lastKey(); }
}

//#############################################################################################################
// Helpers
//#############################################################################################################
export class Collections {

	static sort(list, comparator) { list.sort(comparator ?? null); }

	static shuffle(list) {
		for(let i = list.size() - 1; i > 0; i--) {
			const other = Math.floor(Math.random() * (i + 1));
			list.set(i, list.set(other, list.get(i)));
		}
	}
}

export class Arrays {
	/** asList("a", "b") or asList(array) */
	static asList(...elements) {
		return new ArrayList((elements.length === 1 && Array.isArray(elements[0])) ? elements[0] : elements);
	}
	static toString(array) { return "[" + array.map(element => String(element)).join(", ") + "]"; }
}
