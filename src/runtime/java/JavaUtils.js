/**************************************************************************************************************
 * JavaScript counterparts of various Java classes, like Objects, Scanner, Random, UUID and Base64.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { BigDecimal, RoundingMode } from "./BigDecimal.js";
import { JavaDouble, JavaFloat } from "./JavaDouble.js";
import { IllegalArgumentException, NoSuchElementException, NullPointerException, StringIndexOutOfBoundsException } from "./JavaExceptions.js";

//--------------------------------------------------
// Used to give every object its own number
const IDENTITY_HASHES = new WeakMap();
let identityCounter = 1000;

//--------------------------------------------------
// Buffer to read the bits of a floating point number
const DOUBLE_VIEW = new DataView(new ArrayBuffer(8));

/**************************************************************************************************************
 * Functions for things that are methods of every object, string or number in Java.
 **************************************************************************************************************/
export class JavaUtils {

	//#####################################################################################################
	// Numbers
	//#####################################################################################################

	/******************************************************************************************************
	 * Java throws an exception when null is used as a number, JavaScript would calculate with zero.
	 ******************************************************************************************************/
	static unbox(value) {
		if(value == null) { throw new NullPointerException("The value is null, but a number is needed."); }
		return value;
	}

	/** Like Math.toRadians() in Java. */
	static toRadians(degrees) { return degrees * 0.017453292519943295; }

	/** Returns true if the value is something that is a java.lang.Number in Java. */
	static isNumber(value) {
		return typeof value === "number"
			|| typeof value === "bigint"
			|| (value !== null && typeof value === "object" && typeof value.doubleValue === "function");
	}

	static doubleValue(number) {
		if(number == null) { throw new NullPointerException("Cannot read the number because the value is null"); }
		return (typeof number === "object") ? number.doubleValue() : Number(number);
	}

	static floatValue(number) { return Math.fround(JavaUtils.doubleValue(number)); }

	/** Cuts off the decimals and keeps the lowest 32 bits. Doubles are limited to the range of an int. */
	static intValue(number) {
		if(number != null && typeof number.intValue === "function") { return number.intValue(); }
		const value = Math.trunc(JavaUtils.doubleValue(number));
		if(Number.isNaN(value)) { return 0; }
		if(JavaUtils._isFloatingPoint(number)) { return Math.min(2147483647, Math.max(-2147483648, value)); }
		return value | 0;
	}

	static longValue(number) {
		if(number != null && typeof number.longValue === "function") { return number.longValue(); }
		const value = Math.trunc(JavaUtils.doubleValue(number));
		return Number.isNaN(value) ? 0 : value;
	}

	static _isFloatingPoint(number) {
		return number instanceof JavaDouble || number instanceof JavaFloat || !Number.isInteger(number);
	}

	//#####################################################################################################
	// Objects
	//#####################################################################################################

	/** Compares by value, both sides can be null. */
	static equals(a, b) {
		if(a === b) { return true; }
		if(a == null || b == null) { return a == b; }
		if(typeof a === "object" && typeof a.equals === "function") { return a.equals(b); }
		return false;
	}

	static equalsIgnoreCase(a, b) {
		if(a == null || b == null) { return a == b; }
		return a === b || a.toLowerCase() === b.toLowerCase();
	}

	/** Returns a negative number, zero or a positive number. Text is compared by character codes. */
	static compare(a, b) {
		if(a == null || b == null) { throw new NullPointerException("Cannot compare with null"); }
		if(typeof a === "object" && typeof a.compareTo === "function") { return a.compareTo(b); }
		if(JavaUtils.isNumber(a) && JavaUtils.isNumber(b)) {
			const left = JavaUtils.doubleValue(a);
			const right = JavaUtils.doubleValue(b);
			if(left < right) { return -1; }
			if(left > right) { return 1; }
			if(Object.is(left, right)) { return 0; }
			// rest of the order used by Double.compare(): -0.0 < 0.0 < NaN
			if(Number.isNaN(left)) { return 1; }
			if(Number.isNaN(right)) { return -1; }
			return Object.is(left, -0) ? -1 : 1;
		}
		return (a < b) ? -1 : ((a > b) ? 1 : 0);
	}

	static hashCode(value) {
		if(value == null) { return 0; }
		switch(typeof value) {
			case "string": {
				let hash = 0;
				for(let i = 0; i < value.length; i++) { hash = (Math.imul(31, hash) + value.charCodeAt(i)) | 0; }
				return hash;
			}
			case "boolean": return value ? 1231 : 1237;
			case "number":
				if(Number.isInteger(value)) { return JavaUtils.longHash(value); }
				return JavaUtils.doubleHash(value);
			case "bigint": return JavaUtils.longHash(Number(value));
			default: break;
		}
		if(value instanceof JavaDouble) { return JavaUtils.doubleHash(value.doubleValue()); }
		if(typeof value.hashCode === "function") { return value.hashCode(); }
		return JavaUtils.identityHashCode(value);
	}

	/** The same as Integer.hashCode() for all numbers that fit into an int. */
	static longHash(value) {
		if(value >= -2147483648 && value <= 2147483647) { return value | 0; }
		const long = BigInt.asUintN(64, BigInt(value));
		return Number(BigInt.asIntN(32, long ^ (long >> 32n)));
	}

	static doubleHash(value) {
		DOUBLE_VIEW.setFloat64(0, value);
		return DOUBLE_VIEW.getInt32(0) ^ DOUBLE_VIEW.getInt32(4);
	}

	static identityHashCode(object) {
		if(object == null) { return 0; }
		if(!IDENTITY_HASHES.has(object)) { IDENTITY_HASHES.set(object, ++identityCounter); }
		return IDENTITY_HASHES.get(object);
	}

	//#####################################################################################################
	// Text
	//#####################################################################################################

	/******************************************************************************************************
	 * Counterpart of String.format(). Supports %s, %S, %d, %f, %x, %b, %c, %n and %% with the flags "-0+," as
	 * well as width and precision.
	 ******************************************************************************************************/
	static format(pattern, ...values) {
		let index = 0;
		return pattern.replace(/%(?:(\d+)\$)?([-0+, ]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g
			, (whole, position, flags, width, precision, type) => {

			if(type === "%") { return "%"; }
			if(type === "n") { return "\n"; }

			const value = (position != null) ? values[parseInt(position, 10) - 1] : values[index++];
			let result;
			switch(type) {
				case "s": case "S":
					result = String(value ?? null);
					if(precision != null) { result = result.substring(0, parseInt(precision, 10)); }
					if(type === "S") { result = result.toUpperCase(); }
				break;
				case "b": result = String((typeof value === "boolean") ? value : value != null); break;
				case "c": result = String(value); break;
				case "x": result = value.toString(16); break;
				case "d": result = String(value); break;
				case "f": {
					const decimals = (precision != null) ? parseInt(precision, 10) : 6;
					result = BigDecimal.valueOf(value).setScale(decimals, RoundingMode.HALF_UP).toPlainString();
				}
				break;
				default: throw new IllegalArgumentException("Conversion = '"+type+"'");
			}

			if(type === "d" || type === "f") {
				if(flags.includes(",")) { result = result.replace(/\d+/, digits => digits.replace(/\B(?=(\d{3})+$)/g, ",")); }
				if(flags.includes("+") && !result.startsWith("-")) { result = "+"+result; }
				if(flags.includes("0") && width != null) {
					const sign = /^[+-]/.exec(result)?.[0] ?? "";
					result = sign + result.substring(sign.length).padStart(parseInt(width, 10) - sign.length, "0");
				}
			}

			if(width == null) { return result; }
			return flags.includes("-") ? result.padEnd(parseInt(width, 10)) : result.padStart(parseInt(width, 10));
		});
	}
}

/**************************************************************************************************************
 * Counterpart of java.util.Objects.
 **************************************************************************************************************/
export class Objects {
	static equals(a, b) { return JavaUtils.equals(a, b); }
	static hash(...values) {
		let hash = 1;
		for(const value of values) { hash = (Math.imul(31, hash) + JavaUtils.hashCode(value)) | 0; }
		return hash;
	}
}

/**************************************************************************************************************
 * Methods of java.lang.String that throw an exception for a wrong position. JavaScript never does: substring()
 * swaps the positions if the end is before the beginning, and charAt() returns an empty text.
 *
 * Has to be used for every position that is calculated and could be outside of the text. Otherwise a query that
 * stops with an error in Java would return wrong values, or would never end.
 **************************************************************************************************************/
export class JavaString {

	/******************************************************************************************************
	 * @param message (optional) used for the exception instead of the one of Java, which only has positions
	 ******************************************************************************************************/
	static substring(text, begin, end = text.length, message = null) {
		if(begin < 0 || end > text.length || begin > end) {
			throw new StringIndexOutOfBoundsException(message ?? "begin "+begin+", end "+end+", length "+text.length);
		}
		return text.substring(begin, end);
	}

	/******************************************************************************************************
	 * @param message (optional) see substring()
	 ******************************************************************************************************/
	static charAt(text, index, message = null) {
		if(index < 0 || index >= text.length) {
			throw new StringIndexOutOfBoundsException(message ?? "index "+index+", length "+text.length);
		}
		return text.charAt(index);
	}
}

/**************************************************************************************************************
 * Counterpart of the class Strings of Google Guava, and of String.isBlank().
 **************************************************************************************************************/
export class Strings {
	static isNullOrEmpty(text) { return text == null || text === ""; }
	static nullToEmpty(text) { return text ?? ""; }
	static isBlank(text) { return text == null || text.trim() === ""; }
}

/**************************************************************************************************************
 * Counterpart of the class NumberUtils of Apache Commons.
 **************************************************************************************************************/
export class NumberUtils {

	/** True for digits with an optional minus and an optional decimal point, that is not at the end. */
	static isParsable(text) {
		if(text == null || text === "" || text.endsWith(".")) { return false; }
		return /^-?(\p{Nd}+|\p{Nd}*\.\p{Nd}+)$/u.test(text);
	}
}

/**************************************************************************************************************
 * Counterpart of java.lang.StringBuilder.
 **************************************************************************************************************/
export class StringBuilder {

	text = "";

	constructor(text = "") { this.text = String(text); }

	append(value) { this.text += String(value ?? null); return this; }
	length() { return this.text.length; }
	toString() { return this.text; }

	deleteCharAt(index) {
		if(index < 0 || index >= this.text.length) {
			throw new IllegalArgumentException("index "+index+",length "+this.text.length);
		}
		this.text = this.text.substring(0, index) + this.text.substring(index + 1);
		return this;
	}
}

/**************************************************************************************************************
 * Counterpart of java.util.Scanner, limited to what is needed to read a text line by line.
 **************************************************************************************************************/
export class Scanner {

	lines = null;
	position = 0;

	constructor(text) {
		this.lines = text.split(/\r\n|[\n\r\u2028\u2029\u0085]/);
		// a line break at the end does not start a new line
		if(this.lines[this.lines.length - 1] === "") { this.lines.pop(); }
	}

	hasNextLine() { return this.position < this.lines.length; }

	/** Returns true if there is anything else than blanks left. */
	hasNext() {
		for(let i = this.position; i < this.lines.length; i++) {
			if(this.lines[i].trim() !== "") { return true; }
		}
		return false;
	}

	nextLine() {
		if(!this.hasNextLine()) { throw new NoSuchElementException("No line found"); }
		return this.lines[this.position++];
	}

	close() { this.lines = []; }
}

/**************************************************************************************************************
 * Counterpart of java.lang.System.
 **************************************************************************************************************/
export class System {
	static out = { println(value = "") { console.log(String(value)); } };
	static currentTimeMillis() { return Date.now(); }
	static nanoTime() { return Math.round(performance.now() * 1000000); }
}

/**************************************************************************************************************
 * Counterpart of java.util.concurrent.TimeUnit. Converts and cuts off the decimals.
 **************************************************************************************************************/
export class TimeUnit {

	static NANOSECONDS = new TimeUnit(1);
	static MICROSECONDS = new TimeUnit(1e3);
	static MILLISECONDS = new TimeUnit(1e6);
	static SECONDS = new TimeUnit(1e9);
	static MINUTES = new TimeUnit(60e9);
	static HOURS = new TimeUnit(3600e9);
	static DAYS = new TimeUnit(86400e9);

	constructor(nanos) { this.nanos = nanos; }

	convertTo(amount, unit) { return Math.trunc(amount * this.nanos / unit.nanos); }
	toNanos(amount) { return this.convertTo(amount, TimeUnit.NANOSECONDS); }
	toMicros(amount) { return this.convertTo(amount, TimeUnit.MICROSECONDS); }
	toMillis(amount) { return this.convertTo(amount, TimeUnit.MILLISECONDS); }
	toSeconds(amount) { return this.convertTo(amount, TimeUnit.SECONDS); }
	toMinutes(amount) { return this.convertTo(amount, TimeUnit.MINUTES); }
	toHours(amount) { return this.convertTo(amount, TimeUnit.HOURS); }
	toDays(amount) { return this.convertTo(amount, TimeUnit.DAYS); }
}

/**************************************************************************************************************
 * Counterpart of java.util.Random and java.util.concurrent.ThreadLocalRandom.
 * The upper bounds are always exclusive.
 **************************************************************************************************************/
export class Random {

	/** nextInt(), nextInt(bound) or nextInt(origin, bound) */
	nextInt(from, to) {
		if(from === undefined) { return Math.floor(Math.random() * 4294967296) - 2147483648; }
		if(to === undefined) { to = from; from = 0; }
		if(to <= from) { throw new IllegalArgumentException("bound must be greater than origin"); }
		return from + Math.floor(Math.random() * (to - from));
	}

	nextLong(from, to) { return this.nextInt(from, to); }
	nextFloat() { return Math.fround(Math.floor(Math.random() * 16777216) / 16777216); }

	nextDouble(from = 0, to = 1) {
		if(!(from < to)) { throw new IllegalArgumentException("bound must be greater than origin"); }
		const result = from + Math.random() * (to - from);
		return (result < to) ? result : from;
	}
}

export class ThreadLocalRandom extends Random {
	static instance = new ThreadLocalRandom();
	static current() { return ThreadLocalRandom.instance; }
}

/**************************************************************************************************************
 * Counterpart of java.util.UUID. Works on pages without https too, where crypto.randomUUID() does not exist.
 **************************************************************************************************************/
export class UUID {
	static randomUUID() {
		if(typeof globalThis.crypto?.randomUUID === "function") { return globalThis.crypto.randomUUID(); }
		return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, char => {
			const value = Math.floor(Math.random() * 16);
			return ((char === "x") ? value : (value & 3) | 8).toString(16);
		});
	}
}

/**************************************************************************************************************
 * Counterpart of java.util.Base64, texts are handled as UTF-8.
 **************************************************************************************************************/
export class Base64 {

	/** Encoder which uses "-" and "_" instead of "+" and "/". */
	static getUrlEncoder() {
		return { encodeToString: text => Base64.encode(text).replaceAll("+", "-").replaceAll("/", "_") };
	}

	static getEncoder() {
		return { encodeToString: text => Base64.encode(text) };
	}

	static getDecoder() {
		return { decode: base64 => Base64.decode(base64) };
	}

	static encode(text) {
		let binary = "";
		for(const byte of new TextEncoder().encode(text)) { binary += String.fromCharCode(byte); }
		return btoa(binary);
	}

	/******************************************************************************************************
	 * Like the decoder in Java, this accepts only the characters of the standard alphabet.
	 ******************************************************************************************************/
	static decode(base64) {
		const illegal = /[^A-Za-z0-9+/=]/.exec(base64);
		if(illegal != null) {
			throw new IllegalArgumentException("Illegal base64 character "+illegal[0].charCodeAt(0).toString(16));
		}
		const content = base64.replace(/=+$/, "");
		if(content.length % 4 === 1) {
			throw new IllegalArgumentException("Last unit does not have enough valid bits");
		}
		return new TextDecoder().decode(Uint8Array.from(atob(content), char => char.charCodeAt(0)));
	}
}
