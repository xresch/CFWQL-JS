/**************************************************************************************************************
 * Reads JSON the same tolerant way as the library Gson does in lenient mode. In addition to the standard it
 * accepts:
 *   - names and texts without quotes or with single quotes
 *   - comments: //, # and block comments
 *   - semicolons instead of commas, "=" and "=>" instead of colons
 *   - missing values in arrays, they are null
 *
 * Numbers keep the text as it was written, so that no digits are lost.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonSyntaxException } from "../java/JavaExceptions.js";

export class JsonReader {

	pos = 0;

	/******************************************************************************************************
	 * @param text the JSON string
	 * @param factory creates the elements, functions: object(), array(), string(text), number(text),
	 *        boolean(bool), nullValue()
	 ******************************************************************************************************/
	constructor(text, factory) {
		this.text = text;
		this.factory = factory;
		this.path = [];
	}

	/******************************************************************************************************
	 * Reads the whole text. Text without any content is null.
	 ******************************************************************************************************/
	read() {

		// prefix used by some servers to prevent the execution as a script
		this.skipBlanks();
		if(this.text.startsWith(")]}'\n", this.pos)) { this.pos += 5; }
		if(this.skipBlanks() === "") { return this.factory.nullValue(); }

		const root = this.readTree();

		if(this.skipBlanks() !== "") {
			throw new JsonSyntaxException("JSON document was not fully consumed.");
		}
		return root;
	}

	//#####################################################################################################
	// Errors
	//#####################################################################################################
	location() {
		const before = this.text.substring(0, this.pos).split("\n");
		let path = "$";
		for(const level of this.path) {
			path += (level.isArray) ? "["+level.index+"]" : "."+(level.name ?? "");
		}
		return " at line "+before.length+" column "+(before[before.length - 1].length + 1)+" path "+path;
	}

	syntaxError(message) {
		return new JsonSyntaxException("com.google.gson.stream.MalformedJsonException: "+message+this.location()
				+"\nSee https://github.com/google/gson/blob/main/Troubleshooting.md#malformed-json");
	}

	endOfInput() { return new JsonSyntaxException("java.io.EOFException: End of input"+this.location()); }

	//#####################################################################################################
	// Characters
	//#####################################################################################################

	/** Skips blanks and comments, returns the next character without consuming it. "" at the end of the text. */
	skipBlanks() {
		while(this.pos < this.text.length) {
			const char = this.text.charAt(this.pos);
			if(char === "\n" || char === " " || char === "\r" || char === "\t") { this.pos++; continue; }
			if(char === "\uFEFF" && this.pos === 0) { this.pos++; continue; }

			if(char === "/") {
				const next = this.text.charAt(this.pos + 1);
				if(next === "*") {
					const end = this.text.indexOf("*/", this.pos + 2);
					if(end === -1) { throw this.syntaxError("Unterminated comment"); }
					this.pos = end + 2;
					continue;
				}
				if(next === "/") { this.skipLine(); continue; }
				return char;
			}
			if(char === "#") { this.skipLine(); continue; }
			return char;
		}
		return "";
	}

	skipLine() {
		while(this.pos < this.text.length) {
			const char = this.text.charAt(this.pos++);
			if(char === "\n" || char === "\r") { return; }
		}
	}

	/** Like skipBlanks(), but the text must not be at the end. */
	nextChar() {
		const char = this.skipBlanks();
		if(char === "") { throw this.endOfInput(); }
		return char;
	}

	//#####################################################################################################
	// Values
	//#####################################################################################################

	/******************************************************************************************************
	 * Reads a value with everything it contains. Uses an own stack instead of recursion, so that deeply
	 * nested data is not a problem.
	 ******************************************************************************************************/
	readTree() {

		const stack = [];
		let root;
		let current = null;

		while(true) {

			//---------------------------------
			// Find next value or the end of the current array or object
			let name = null;
			if(current != null) {
				const isEnd = current.isArray ? this.toNextArrayValue(current) : (name = this.toNextName(current)) == null;
				if(isEnd) {
					this.pos++;
					stack.pop();
					this.path.pop();
					if(stack.length === 0) { return root; }
					current = stack[stack.length - 1];
					continue;
				}
			}

			//---------------------------------
			// Read value
			const char = (current?.isMissing) ? "" : this.nextChar();
			let element;
			let level = null;
			if(current?.isMissing) {
				element = this.factory.nullValue();
				current.isMissing = false;
			}else if(char === "[") {
				this.pos++;
				element = this.factory.array();
				level = { element: element, isArray: true, index: 0, isEmpty: true, isMissing: false };
			}else if(char === "{") {
				this.pos++;
				element = this.factory.object();
				level = { element: element, isArray: false, name: null, isEmpty: true };
			}else {
				element = this.readPrimitive(char);
			}

			//---------------------------------
			// Add to parent
			if(current == null) { root = element; }
			else if(current.isArray) { current.element.add(element); }
			else { current.element.add(name, element); }

			if(level != null) {
				stack.push(level);
				this.path.push(level);
				current = level;
			}else if(current == null) {
				return root;
			}
		}
	}

	/** Moves to the next value of the array. Returns true at the end of the array. */
	toNextArrayValue(level) {

		if(!level.isEmpty) {
			const separator = this.nextChar();
			if(separator === "]") { return true; }
			if(separator !== "," && separator !== ";") { this.pos++; throw this.syntaxError("Unterminated array"); }
			this.pos++;
			level.index++;
		}

		const char = this.nextChar();
		if(char === "]" && level.isEmpty) { return true; }
		level.isEmpty = false;

		// nothing between two separators: value is null
		if(char === "]" || char === "," || char === ";") { level.isMissing = true; }
		return false;
	}

	/** Reads the next name of the object. Returns null at the end of the object. */
	toNextName(level) {

		if(!level.isEmpty) {
			const separator = this.nextChar();
			if(separator === "}") { return null; }
			if(separator !== "," && separator !== ";") { this.pos++; throw this.syntaxError("Unterminated object"); }
			this.pos++;
		}

		const char = this.nextChar();
		if(char === "}") {
			if(level.isEmpty) { return null; }
			this.pos++;
			throw this.syntaxError("Expected name");
		}

		let name;
		if(char === "\"" || char === "'") { this.pos++; name = this.readQuoted(char); }
		else {
			name = this.readUnquoted();
			if(name === "") { this.pos++; throw this.syntaxError("Expected name"); }
		}
		level.isEmpty = false;
		level.name = name;

		const colon = this.nextChar();
		this.pos++;
		if(colon === "=") {
			if(this.text.charAt(this.pos) === ">") { this.pos++; }
		}else if(colon !== ":") {
			throw this.syntaxError("Expected ':'");
		}
		return name;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	readPrimitive(char) {

		if(char === "\"" || char === "'") {
			this.pos++;
			return this.factory.string( this.readQuoted(char) );
		}

		const literal = this.readUnquoted();
		if(literal === "") { this.pos++; throw this.syntaxError("Expected value"); }

		switch(literal.toLowerCase()) {
			case "true": return this.factory.boolean(true);
			case "false": return this.factory.boolean(false);
			case "null": return this.factory.nullValue();
			default: break;
		}

		if(/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(literal)) { return this.factory.number(literal); }
		return this.factory.string(literal);
	}

	readUnquoted() {
		const start = this.pos;
		while(this.pos < this.text.length && !"/\\;#={}[]:, \t\f\r\n".includes(this.text.charAt(this.pos))) { this.pos++; }
		return this.text.substring(start, this.pos);
	}

	/******************************************************************************************************
	 * Reads until the closing quote and resolves the escaped characters.
	 ******************************************************************************************************/
	readQuoted(quote) {

		let result = "";
		let start = this.pos;

		while(this.pos < this.text.length) {
			const char = this.text.charAt(this.pos);

			if(char === quote) {
				result += this.text.substring(start, this.pos++);
				return result;
			}

			if(char === "\\") {
				result += this.text.substring(start, this.pos++);
				result += this.readEscaped();
				start = this.pos;
				continue;
			}
			this.pos++;
		}
		throw this.syntaxError("Unterminated string");
	}

	readEscaped() {

		if(this.pos === this.text.length) { throw this.syntaxError("Unterminated escape sequence"); }

		const char = this.text.charAt(this.pos++);
		switch(char) {
			case "u": {
				const hex = this.text.substring(this.pos, this.pos + 4);
				if(hex.length < 4) { throw this.syntaxError("Unterminated escape sequence"); }
				if(!/^[0-9a-fA-F]{4}$/.test(hex)) { throw this.syntaxError("Malformed Unicode escape \\u"+hex); }
				this.pos += 4;
				return String.fromCharCode(parseInt(hex, 16));
			}
			case "t": return "\t";
			case "b": return "\b";
			case "n": return "\n";
			case "r": return "\r";
			case "f": return "\f";
			case "\n": case "'": case "\"": case "\\": case "/": return char;
			default: throw this.syntaxError("Invalid escape sequence");
		}
	}
}
