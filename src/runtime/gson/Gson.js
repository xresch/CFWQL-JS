/**************************************************************************************************************
 * JavaScript counterparts of the JSON classes of the library Gson. The query engine works with these objects
 * instead of plain JavaScript objects, because they:
 *   - keep the order of the fields, plain objects move names like "1" to the front
 *   - keep all digits of numbers
 *   - can have fields with any name, also "__proto__"
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { BigDecimal } from "../java/BigDecimal.js";
import { ArrayList, LinkedHashMap } from "../java/JavaCollections.js";
import { JavaDouble } from "../java/JavaDouble.js";
import { IllegalStateException, IndexOutOfBoundsException, NullPointerException, NumberFormatException, UnsupportedOperationException } from "../java/JavaExceptions.js";
import { Integer, JavaBoolean, Long } from "../java/JavaNumbers.js";
import { JavaUtils } from "../java/JavaUtils.js";
import { JsonReader } from "./JsonReader.js";

/**************************************************************************************************************
 * A number that was read from a JSON string. Keeps the text and converts it when needed.
 **************************************************************************************************************/
export class LazilyParsedNumber {

	constructor(text) { this.text = text; }

	doubleValue() {
		if(!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(this.text.trim())) {
			throw new NumberFormatException('For input string: "'+this.text+'"');
		}
		return Number(this.text);
	}
	intValue() { return new BigDecimal(this.text).intValue(); }
	longValue() { return new BigDecimal(this.text).longValue(); }
	toString() { return this.text; }
	equals(other) { return other instanceof LazilyParsedNumber && other.text === this.text; }
	hashCode() { return JavaUtils.hashCode(this.text); }
	[Symbol.toPrimitive](hint) { return (hint === "number") ? this.doubleValue() : this.text; }
}

/**************************************************************************************************************
 * Writes elements as text.
 **************************************************************************************************************/
class JsonWriter {

	static ESCAPES = { "\"": "\\\"", "\\": "\\\\", "\t": "\\t", "\b": "\\b", "\n": "\\n", "\r": "\\r", "\f": "\\f" };

	constructor(isHtmlSafe, indent) {
		this.isHtmlSafe = isHtmlSafe;
		this.indent = indent;
	}

	string(text) {
		const expression = this.isHtmlSafe ? /["\\\u0000-\u001f\u2028\u2029<>&=']/g : /["\\\u0000-\u001f\u2028\u2029]/g;
		return "\"" + text.replace(expression, char => JsonWriter.ESCAPES[char]
								?? "\\u"+char.charCodeAt(0).toString(16).padStart(4, "0")) + "\"";
	}

	/** Uses an own stack instead of recursion, so that deeply nested data is not a problem. */
	element(root) {

		const parts = [];
		const stack = [];
		const colon = (this.indent != null) ? ": " : ":";
		const newLine = level => (this.indent != null) ? "\n" + this.indent.repeat(level) : "";

		const write = element => {
			if(element == null || element.isJsonNull()) { parts.push("null"); return; }
			if(element.isJsonPrimitive()) {
				parts.push( element.isString() ? this.string(element.getAsString()) : element.getAsString() );
				return;
			}
			const isArray = element.isJsonArray();
			if(element.isEmpty()) { parts.push(isArray ? "[]" : "{}"); return; }

			parts.push(isArray ? "[" : "{");
			const children = (isArray ? element : element.entrySet())[Symbol.iterator]();
			stack.push({ children: children, isArray: isArray, isFirst: true });
		};

		write(root);
		while(stack.length > 0) {
			const current = stack[stack.length - 1];
			const next = current.children.next();
			if(next.done) {
				stack.pop();
				parts.push( newLine(stack.length) + (current.isArray ? "]" : "}") );
				continue;
			}

			parts.push( (current.isFirst ? "" : ",") + newLine(stack.length) );
			current.isFirst = false;
			if(current.isArray) { write(next.value); }
			else {
				parts.push( this.string(next.value.getKey()) + colon );
				write(next.value.getValue());
			}
		}
		return parts.join("");
	}
}

/** Creates the JSON string. Unsafe characters for HTML are escaped as \u003c if isHtmlSafe is true. */
export function writeJson(element, isHtmlSafe = false, indent = null) {
	return new JsonWriter(isHtmlSafe, indent).element(element);
}

/** Parses a JSON string and returns a JsonElement. Throws a JsonSyntaxException if it is not valid. */
export function parseJson(text) {
	return new JsonReader(text, {
		  object: () => new JsonObject()
		, array: () => new JsonArray()
		, string: value => new JsonPrimitive(value)
		, number: value => new JsonPrimitive(new LazilyParsedNumber(value))
		, boolean: value => new JsonPrimitive(value)
		, nullValue: () => JsonNull.INSTANCE
	}).read();
}

/**************************************************************************************************************
 * Base class of all elements.
 **************************************************************************************************************/
export class JsonElement {

	isJsonArray() { return this instanceof JsonArray; }
	isJsonObject() { return this instanceof JsonObject; }
	isJsonPrimitive() { return this instanceof JsonPrimitive; }
	isJsonNull() { return this instanceof JsonNull; }

	getAsJsonObject() { return this.castOrThrow(this.isJsonObject(), "Object"); }
	getAsJsonArray() { return this.castOrThrow(this.isJsonArray(), "Array"); }
	getAsJsonPrimitive() { return this.castOrThrow(this.isJsonPrimitive(), "Primitive"); }
	getAsJsonNull() { return this.castOrThrow(this.isJsonNull(), "Null"); }

	castOrThrow(isCorrect, type) {
		if(isCorrect) { return this; }
		throw new IllegalStateException("Not a JSON "+type+": "+this);
	}

	unsupported() { return new UnsupportedOperationException(this.constructor.name); }
	getAsBoolean() { throw this.unsupported(); }
	getAsNumber() { throw this.unsupported(); }
	getAsString() { throw this.unsupported(); }
	getAsDouble() { throw this.unsupported(); }
	getAsFloat() { throw this.unsupported(); }
	getAsLong() { throw this.unsupported(); }
	getAsInt() { throw this.unsupported(); }
	getAsBigDecimal() { throw this.unsupported(); }

	toString() { return writeJson(this); }

	/** Prevents that JSON.stringify() creates something unexpected. */
	toJSON() { return toPlainValue(this); }
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class JsonNull extends JsonElement {
	static INSTANCE = new JsonNull();
	deepCopy() { return JsonNull.INSTANCE; }
	equals(other) { return other instanceof JsonNull; }
	hashCode() { return 1231; }
}

/**************************************************************************************************************
 * A string, number or boolean.
 **************************************************************************************************************/
export class JsonPrimitive extends JsonElement {

	constructor(value) {
		super();
		if(value == null) { throw new NullPointerException("The value of a JsonPrimitive cannot be null"); }
		this.value = value;
	}

	isBoolean() { return typeof this.value === "boolean"; }
	isString() { return typeof this.value === "string"; }
	isNumber() { return JavaUtils.isNumber(this.value); }

	deepCopy() { return this; }

	getAsBoolean() { return this.isBoolean() ? this.value : JavaBoolean.parseBoolean(this.getAsString()); }
	getAsNumber() { return this.isNumber() ? this.value : (this.isString() ? new LazilyParsedNumber(this.value) : this.notANumber()); }
	notANumber() { throw new UnsupportedOperationException("Primitive is neither a number nor a string"); }

	getAsString() {
		if(typeof this.value === "string") { return this.value; }
		if(typeof this.value === "number") { return numberToString(this.value); }
		return this.value.toString();
	}

	getAsDouble() { return this.isNumber() ? JavaUtils.doubleValue(this.value) : new LazilyParsedNumber(this.getAsString()).doubleValue(); }
	getAsFloat() { return Math.fround(this.getAsDouble()); }
	getAsLong() { return this.isNumber() ? JavaUtils.longValue(this.value) : Long.parseLong(this.getAsString()); }
	getAsInt() { return this.isNumber() ? JavaUtils.intValue(this.value) : Integer.parseInt(this.getAsString()); }
	getAsBigDecimal() { return (this.value instanceof BigDecimal) ? this.value : new BigDecimal(this.getAsString()); }

	equals(other) {
		if(this === other) { return true; }
		if(!(other instanceof JsonPrimitive)) { return false; }
		if(this.isNumber() && other.isNumber()) {
			if(this.value instanceof BigDecimal && other.value instanceof BigDecimal) { return this.value.compareTo(other.value) === 0; }
			const left = JavaUtils.doubleValue(this.value);
			const right = JavaUtils.doubleValue(other.value);
			return left === right || (Number.isNaN(left) && Number.isNaN(right));
		}
		return this.value === other.value;
	}

	hashCode() {
		if(!this.isNumber()) { return JavaUtils.hashCode(this.value); }
		if(Number.isInteger(this.value)) { return JavaUtils.longHash(this.value); }
		return JavaUtils.doubleHash(JavaUtils.doubleValue(this.value));
	}
}

/** Whole numbers have no decimals, everything else is written like a double in Java. */
function numberToString(value) {
	if(Number.isInteger(value)) { return (Math.abs(value) < 1e21) ? String(value) : BigInt(value).toString(); }
	return JavaDouble.toString(value);
}

/** Converts null, strings, numbers and booleans to an element. */
function toElement(value) {
	if(value == null) { return JsonNull.INSTANCE; }
	return (value instanceof JsonElement) ? value : new JsonPrimitive(value);
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class JsonArray extends JsonElement {

	elements = [];

	[Symbol.iterator]() { return this.elements[Symbol.iterator](); }

	size() { return this.elements.length; }
	isEmpty() { return this.elements.length === 0; }

	/** Adds an element, or a string, number, boolean or null. */
	add(value) { this.elements.push(toElement(value)); }
	addAll(array) { for(const element of [...array]) { this.elements.push(element); } }

	checkIndex(index) {
		if(!(index >= 0 && index < this.elements.length)) {
			throw new IndexOutOfBoundsException("Index "+index+" out of bounds for length "+this.elements.length);
		}
	}

	get(index) {
		this.checkIndex(index);
		return this.elements[index];
	}

	set(index, value) {
		this.checkIndex(index);
		const previous = this.elements[index];
		this.elements[index] = toElement(value);
		return previous;
	}

	/** Removes by index and returns the element, or removes an element and returns true if it was found. */
	remove(indexOrElement) {
		if(typeof indexOrElement === "number") {
			this.checkIndex(indexOrElement);
			return this.elements.splice(indexOrElement, 1)[0];
		}
		const index = this.indexOf(indexOrElement);
		if(index !== -1) { this.elements.splice(index, 1); }
		return index !== -1;
	}

	indexOf(element) { return this.elements.findIndex(current => JavaUtils.equals(element, current)); }
	contains(element) { return this.indexOf(element) !== -1; }
	asList() { return new ArrayList(this.elements); }
	forEach(consumer) { this.elements.forEach(element => consumer(element)); }

	deepCopy() { return copyTree(this); }

	/** An array with one element can be used like the element. */
	single() {
		if(this.elements.length === 1) { return this.elements[0]; }
		throw new IllegalStateException("Array must have size 1, but has size "+this.elements.length);
	}
	getAsBoolean() { return this.single().getAsBoolean(); }
	getAsNumber() { return this.single().getAsNumber(); }
	getAsString() { return this.single().getAsString(); }
	getAsDouble() { return this.single().getAsDouble(); }
	getAsFloat() { return this.single().getAsFloat(); }
	getAsLong() { return this.single().getAsLong(); }
	getAsInt() { return this.single().getAsInt(); }
	getAsBigDecimal() { return this.single().getAsBigDecimal(); }

	equals(other) {
		return this === other
			|| (other instanceof JsonArray
				&& other.elements.length === this.elements.length
				&& this.elements.every((element, index) => element.equals(other.elements[index])));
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
export class JsonObject extends JsonElement {

	members = new LinkedHashMap();

	size() { return this.members.size(); }
	isEmpty() { return this.members.isEmpty(); }
	has(name) { return this.members.containsKey(name); }

	/** Returns null if the field does not exist. */
	get(name) { return this.members.get(name); }
	getAsJsonPrimitive(name) { return (name === undefined) ? super.getAsJsonPrimitive() : this.members.get(name); }
	getAsJsonArray(name) { return (name === undefined) ? super.getAsJsonArray() : this.members.get(name); }
	getAsJsonObject(name) { return (name === undefined) ? this : this.members.get(name); }

	add(name, value) {
		if(name == null) { throw new NullPointerException("key == null"); }
		this.members.put(name, toElement(value));
	}
	addProperty(name, value) { this.add(name, value); }
	remove(name) { return this.members.remove(name); }

	keySet() { return this.members.keySet(); }
	entrySet() { return this.members.entrySet(); }

	deepCopy() { return copyTree(this); }

	equals(other) { return this === other || (other instanceof JsonObject && this.members.equals(other.members)); }
	hashCode() { return this.members.hashCode(); }
}

/**************************************************************************************************************
 * Copies an array or object with everything it contains. Does not use recursion, so that deeply nested data is
 * not a problem.
 **************************************************************************************************************/
function copyTree(root) {

	const pending = [];
	const copy = element => {
		if(element instanceof JsonPrimitive || element instanceof JsonNull) { return element; }
		const result = (element instanceof JsonArray) ? new JsonArray() : new JsonObject();
		pending.push([element, result]);
		return result;
	};

	const result = copy(root);
	while(pending.length > 0) {
		const [source, target] = pending.pop();
		if(source instanceof JsonArray) {
			for(const element of source.elements) { target.elements.push(copy(element)); }
		}else {
			for(const entry of source.members.entries()) { target.members.put(entry.key, copy(entry.value)); }
		}
	}
	return result;
}

//#############################################################################################################
// Conversion from and to plain JavaScript values
//#############################################################################################################

/**************************************************************************************************************
 * Converts an element to plain JavaScript values, as JSON.parse() would create them.
 * Numbers that JavaScript cannot represent exactly get rounded.
 **************************************************************************************************************/
export function toPlainValue(root) {

	const pending = [];
	const convert = element => {
		if(element == null || element.isJsonNull()) { return null; }
		if(element.isJsonPrimitive()) {
			return element.isNumber() ? JavaUtils.doubleValue(element.getAsNumber()) : element.value;
		}
		const result = element.isJsonArray() ? [] : {};
		pending.push([element, result]);
		return result;
	};

	const result = convert(root);
	while(pending.length > 0) {
		const [source, target] = pending.pop();
		if(source.isJsonArray()) {
			for(const element of source) { target.push(convert(element)); }
			continue;
		}
		for(const entry of source.entrySet()) {
			const value = convert(entry.getValue());
			if(entry.getKey() === "__proto__") {
				// a normal assignment would change the type of the object
				Object.defineProperty(target, "__proto__", { value: value, enumerable: true, configurable: true, writable: true });
			}else {
				target[entry.getKey()] = value;
			}
		}
	}
	return result;
}

/**************************************************************************************************************
 * Converts plain JavaScript values to elements. The given data is copied and never changed.
 *
 *   undefined, functions and symbols:	ignored in objects, null in arrays (like JSON.stringify())
 *   NaN and Infinity:					null (like JSON.stringify())
 *   BigInt:							number with all its digits
 *   Date:								milliseconds since epoch, as used by the time functions. Invalid dates are null
 *   objects with toJSON():				result of toJSON()
 *   Map:								object
 *   Set:								array
 *   cyclic structures:					throws an error
 **************************************************************************************************************/
export function fromPlainValue(root) {

	// Every container is added to its parent first and filled afterwards. "parents" are the containers around
	// the current one, they are needed to find cyclic structures.
	const pending = [];
	const parents = new Set();

	const convert = value => {

		if(value instanceof JsonElement) { return value.deepCopy(); }

		switch(typeof value) {
			case "string": case "boolean": return new JsonPrimitive(value);
			case "number": return Number.isFinite(value) ? new JsonPrimitive(new BigDecimal(plainNumberToString(value))) : JsonNull.INSTANCE;
			case "bigint": return new JsonPrimitive(new BigDecimal(value, 0));
			case "object": break;
			default: return JsonNull.INSTANCE;
		}

		if(value === null) { return JsonNull.INSTANCE; }
		if(value instanceof Date) { return Number.isNaN(value.getTime()) ? JsonNull.INSTANCE : new JsonPrimitive(value.getTime()); }
		if(value instanceof String || value instanceof Number || value instanceof Boolean) { return convert(value.valueOf()); }

		if(parents.has(value)) {
			throw new IllegalStateException("The data contains a cyclic structure: an object is part of itself.");
		}

		if(typeof value.toJSON === "function") {
			const replacement = value.toJSON();
			if(replacement !== value) { return convert(replacement); }
		}

		const element = (Array.isArray(value) || value instanceof Set) ? new JsonArray() : new JsonObject();
		pending.push({ value: value, element: element });
		return element;
	};

	const result = convert(root);
	while(pending.length > 0) {

		const current = pending.pop();
		if(current.isEnd) { parents.delete(current.value); continue; }

		parents.add(current.value);
		pending.push({ value: current.value, isEnd: true });

		if(current.element instanceof JsonArray) {
			for(const child of current.value) { current.element.add( convert(child) ); }
			continue;
		}

		// only the own fields, nothing inherited
		const entries = (current.value instanceof Map) ? current.value.entries() : Object.entries(current.value);
		for(const [name, child] of entries) {
			if(child === undefined || typeof child === "function" || typeof child === "symbol") { continue; }
			current.element.add(String(name), convert(child));
		}
	}
	return result;
}

/** Shortest text that identifies the number, as a user would write it: 0.1 stays 0.1 */
function plainNumberToString(value) { return Object.is(value, -0) ? "0" : String(value); }
