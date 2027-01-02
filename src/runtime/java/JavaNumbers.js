/**************************************************************************************************************
 * JavaScript counterparts of the Java classes Integer, Long, Boolean and Character.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { NumberFormatException } from "./JavaExceptions.js";

/**************************************************************************************************************
 * Parses a whole number like Integer.parseInt() and Long.parseLong() in Java: no blanks, no decimals.
 **************************************************************************************************************/
function parseWholeNumber(text, radix, min, max) {

	if(text == null) { throw new NumberFormatException("Cannot parse null string"); }

	const string = String(text);
	const digits = (radix === 10) ? "0-9" : "0-9a-zA-Z";
	if( !(new RegExp("^[+-]?["+digits+"]+$")).test(string) ) {
		throw new NumberFormatException('For input string: "'+string+'"');
	}

	const result = (radix === 10) ? BigInt(string.replace(/^\+/, "")) : BigInt(parseInt(string, radix));
	if(result < min || result > max) {
		throw new NumberFormatException('For input string: "'+string+'"');
	}

	return Number(result);
}

/**************************************************************************************************************
 * Counterpart of java.lang.Integer.
 **************************************************************************************************************/
export class Integer {

	static MIN_VALUE = -2147483648;
	static MAX_VALUE = 2147483647;

	static parseInt(text, radix = 10) { return parseWholeNumber(text, radix, -2147483648n, 2147483647n); }
	static compare(a, b) { return (a < b) ? -1 : ((a > b) ? 1 : 0); }
}

/**************************************************************************************************************
 * Counterpart of java.lang.Long. JavaScript numbers are exact up to 2^53.
 **************************************************************************************************************/
export class Long {

	static MAX_VALUE = Number.MAX_SAFE_INTEGER;

	static parseLong(text, radix = 10) { return parseWholeNumber(text, radix, -9223372036854775808n, 9223372036854775807n); }
	static compare(a, b) { return (a < b) ? -1 : ((a > b) ? 1 : 0); }
}

/**************************************************************************************************************
 * Counterpart of java.lang.Boolean.
 **************************************************************************************************************/
export class JavaBoolean {

	/** Everything except the text "true"(ignoring case) is false. */
	static parseBoolean(text) { return text != null && String(text).toLowerCase() === "true"; }
	static compare(a, b) { return (a === b) ? 0 : (a ? 1 : -1); }
}

/**************************************************************************************************************
 * Counterpart of java.lang.Character. Characters are strings with the length of one.
 **************************************************************************************************************/
export class Character {

	static compare(a, b) { return a.charCodeAt(0) - b.charCodeAt(0); }

	static toUpperCase(char) {
		const upper = char.toUpperCase();
		return (upper.length === 1) ? upper : char;
	}

	static toLowerCase(char) {
		const lower = char.toLowerCase();
		return (lower.length === 1) ? lower : char;
	}

	static isLowerCase(char) { return /^\p{Lowercase}$/u.test(char); }
	static isUpperCase(char) { return /^\p{Uppercase}$/u.test(char); }
	static isDigit(char) { return /^\p{Nd}$/u.test(char); }
	static isWhitespace(char) { return /^[\t-\r\x1C-\x1F\p{Zs}\p{Zl}\p{Zp}]$/u.test(char) && !/[\u00A0\u2007\u202F]/.test(char); }

	/** Returns the numeric value of the digit, or -1 if the character is not a digit in the given radix. */
	static digit(char, radix) {
		const value = /^[0-9a-zA-Z]$/.test(char) ? parseInt(char, 36) : -1;
		return (value < radix) ? value : -1;
	}
}
