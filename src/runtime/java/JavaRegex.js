/**************************************************************************************************************
 * JavaScript counterparts of the Java classes for regular expressions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { IllegalStateException, IndexOutOfBoundsException, PatternSyntaxException } from "./JavaExceptions.js";

//--------------------------------------------------
// Java specific classes, written for the "v" mode of JavaScript regular expressions
const LINE_END = "\\n\\r\\u{85}\\u{2028}\\u{2029}";

const SHORTHANDS = {
	  d: "[0-9]"
	, D: "[^0-9]"
	, w: "[a-zA-Z0-9_]"
	, W: "[^a-zA-Z0-9_]"
	, s: "[ \\t\\n\\u{b}\\f\\r]"
	, S: "[^ \\t\\n\\u{b}\\f\\r]"
	, h: "[ \\t\\u{a0}\\u{1680}\\u{180e}\\u{2000}-\\u{200a}\\u{202f}\\u{205f}\\u{3000}]"
	, H: "[^ \\t\\u{a0}\\u{1680}\\u{180e}\\u{2000}-\\u{200a}\\u{202f}\\u{205f}\\u{3000}]"
	, v: "[\\n\\u{b}\\f\\r\\u{85}\\u{2028}\\u{2029}]"
	, V: "[^\\n\\u{b}\\f\\r\\u{85}\\u{2028}\\u{2029}]"
};

const POSIX_CLASSES = {
	  Lower: "[a-z]"
	, Upper: "[A-Z]"
	, ASCII: "[\\u{0}-\\u{7f}]"
	, Alpha: "[a-zA-Z]"
	, Digit: "[0-9]"
	, Alnum: "[a-zA-Z0-9]"
	, Punct: "[\\u{21}-\\u{2f}\\u{3a}-\\u{40}\\u{5b}-\\u{60}\\u{7b}-\\u{7e}]"
	, Graph: "[\\u{21}-\\u{7e}]"
	, Print: "[\\u{20}-\\u{7e}]"
	, Blank: "[ \\t]"
	, Cntrl: "[\\u{0}-\\u{1f}\\u{7f}]"
	, XDigit: "[0-9a-fA-F]"
	, Space: "[ \\t\\n\\u{b}\\f\\r]"
	, javaLowerCase: "\\p{Lowercase}"
	, javaUpperCase: "\\p{Uppercase}"
	, javaWhitespace: "\\p{White_Space}"
	, javaLetter: "\\p{L}"
	, javaDigit: "\\p{Nd}"
	, javaLetterOrDigit: "[\\p{L}\\p{Nd}]"
};

const BINARY_PROPERTIES = {
	  ALPHABETIC: "Alphabetic", IDEOGRAPHIC: "Ideographic", LETTER: "L", LOWERCASE: "Lowercase", UPPERCASE: "Uppercase"
	, WHITE_SPACE: "White_Space", WHITESPACE: "White_Space", DIGIT: "Nd", EMOJI: "Emoji", TITLECASE: "Lt", PUNCTUATION: "P"
};

/**************************************************************************************************************
 * Translates a regular expression with the syntax of Java into one for JavaScript.
 *
 * Handled differences: inline flags like (?i), possessive quantifiers, atomic groups, \Q...\E, character class
 * intersections and unions, POSIX classes, \A \z \Z \h \R, ASCII meaning of \s, line ends for "." "^" and "$".
 *
 * Every group of the expression gets a name("g1", "g2" ...) so that additional groups do not change the numbers.
 **************************************************************************************************************/
class RegexTranslator {

	constructor(source, flags) {
		this.source = source;
		this.chars = [...source];
		this.pos = 0;
		this.groupCount = 0;
		this.atomicCount = 0;
		this.groupNames = new Map();
		this.flags = { i: false, m: false, s: false, x: false, ...flags };
		this.totalGroups = this.countGroups();
	}

	error(message) {
		return new PatternSyntaxException(message+" near index "+this.pos+"\n"+this.source);
	}

	/** Counts the groups of the whole expression, needed to know if \12 is a reference to group 12. */
	countGroups() {
		const cleaned = this.source.replace(/\\Q[\s\S]*?(\\E|$)/g, "").replace(/\\[\s\S]/g, "").replace(/\[[^\]]*\]/g, "");
		return (cleaned.match(/\((?!\?)|\(\?<(?![=!])/g) ?? []).length;
	}

	peek(offset = 0) { return this.chars[this.pos + offset]; }
	isEnd() { return this.pos >= this.chars.length; }

	startsWith(text) {
		for(let i = 0; i < text.length; i++) { if(this.chars[this.pos + i] !== text[i]) { return false; } }
		return true;
	}

	/** Reads until the given character and skips it. */
	readUntil(end) {
		let result = "";
		while(!this.isEnd() && this.peek() !== end) { result += this.chars[this.pos++]; }
		if(this.isEnd()) { throw this.error("Missing '"+end+"'"); }
		this.pos++;
		return result;
	}

	static literal(char) {
		return /^[a-zA-Z0-9]$/.test(char) ? char : "\\u{"+char.codePointAt(0).toString(16)+"}";
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	translate() {
		const result = this.alternatives();
		if(!this.isEnd()) { throw this.error("Unmatched closing ')'"); }
		return result;
	}

	/******************************************************************************************************
	 * Reads everything until the end of the current group.
	 ******************************************************************************************************/
	alternatives() {

		const outerFlags = { ...this.flags };
		let result = "";
		// groups that have been opened for inline flags
		const opened = [];

		while(!this.isEnd() && this.peek() !== ")") {

			if(this.flags.x) {
				if(/\s/.test(this.peek())) { this.pos++; continue; }
				if(this.peek() === "#") {
					while(!this.isEnd() && this.peek() !== "\n") { this.pos++; }
					continue;
				}
			}

			// flags stay valid after "|": a(?i)b|c means a(?i:b)|(?i:c)
			if(this.peek() === "|") { result += ")".repeat(opened.length) + "|" + opened.join(""); this.pos++; continue; }

			//---------------------------------
			// Inline Flags, valid until the end of the group
			const inline = /^\(\?([imsxduU]*)(?:-([imsxduU]+))?\)/.exec(this.chars.slice(this.pos, this.pos + 24).join(""));
			if(inline != null) {
				this.pos += inline[0].length;
				const ignoreCaseBefore = this.flags.i;
				this.applyFlags(inline[1], inline[2]);
				if(this.flags.i !== ignoreCaseBefore) {
					if(result === "" && this.isTopLevel) {
						this.globalIgnoreCase = this.flags.i;
					}else {
						opened.push(this.flags.i ? "(?i:" : "(?-i:");
						result += opened[opened.length - 1];
					}
				}
				continue;
			}

			result += this.quantified();
		}

		this.flags = outerFlags;
		return result + ")".repeat(opened.length);
	}

	applyFlags(on, off) {
		for(const flag of on ?? "") { this.flags[flag] = true; }
		for(const flag of off ?? "") { this.flags[flag] = false; }
	}

	/******************************************************************************************************
	 * Reads one element together with its quantifier.
	 ******************************************************************************************************/
	quantified() {

		const char = this.peek();
		if("*+?".includes(char)) { throw this.error("Dangling meta character '"+char+"'"); }
		if(char === "{") { throw this.error("Illegal repetition"); }

		const isQuote = this.startsWith("\\Q");
		let element = this.element();

		// in Java a quantifier after a quote belongs to the last character
		if(isQuote) { this.pos--; element = this.quoteTail; }

		let quantifier = "";
		if(!this.isEnd()) {
			if("*+?".includes(this.peek())) {
				quantifier = this.chars[this.pos++];
			}else if(this.peek() === "{") {
				const match = /^\{\d+(,\d*)?\}/.exec(this.chars.slice(this.pos, this.pos + 30).join(""));
				if(match == null) { throw this.error("Illegal repetition"); }
				quantifier = match[0];
				this.pos += quantifier.length;
			}
		}

		const head = isQuote ? this.quoteHead : "";
		if(quantifier === "") { return head + element; }

		// lookarounds cannot be repeated in JavaScript
		if(/^(\(\?<?[=!]|\^|\$|\\b|\\B)/.test(element)) { element = "(?:"+element+")"; }

		if(this.peek() === "?") { this.pos++; return head + element + quantifier + "?"; }
		if(this.peek() === "+") { this.pos++; return head + this.atomic(element + quantifier); }
		return head + element + quantifier;
	}

	/** Once matched, an atomic group does not give anything back. */
	atomic(content) {
		const name = "a"+(++this.atomicCount);
		return "(?:(?=(?<"+name+">"+content+"))\\k<"+name+">)";
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	element() {

		const char = this.chars[this.pos++];

		switch(char) {
			case "(": return this.group();
			case "[": return this.characterClass();
			case "\\": return this.escape(false);
			case ".": return this.flags.s ? "[\\s\\S]" : "[^"+LINE_END+"]";
			case "^":
				if(!this.flags.m) { return "(?<![\\s\\S])"; }
				return "(?:(?:(?<![\\s\\S])|(?<=[\\n\\u{85}\\u{2028}\\u{2029}])|(?<=\\r)(?!\\n))(?=[\\s\\S]))";
			case "$":
				if(!this.flags.m) { return RegexTranslator.END_BEFORE_LINE_BREAK; }
				return "(?:(?![\\s\\S])|(?=[\\r\\u{85}\\u{2028}\\u{2029}])|(?<!\\r)(?=\\n))";
			default: return RegexTranslator.literal(char);
		}
	}

	/** End of the text, or before the line break at the end of the text. */
	static END_BEFORE_LINE_BREAK = "(?:(?![\\s\\S])|(?=(?:\\r\\n|[\\r\\u{85}\\u{2028}\\u{2029}])(?![\\s\\S]))|(?<!\\r)(?=\\n(?![\\s\\S])))";

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	group() {

		let prefix;
		let isAtomic = false;
		const outerFlags = { ...this.flags };

		if(this.peek() !== "?") {
			prefix = "(?<g"+(++this.groupCount)+">";
		}else if(this.startsWith("?:")) { this.pos += 2; prefix = "(?:"; }
		else if(this.startsWith("?=")) { this.pos += 2; prefix = "(?="; }
		else if(this.startsWith("?!")) { this.pos += 2; prefix = "(?!"; }
		else if(this.startsWith("?<=")) { this.pos += 3; prefix = "(?<="; }
		else if(this.startsWith("?<!")) { this.pos += 3; prefix = "(?<!"; }
		else if(this.startsWith("?>")) { this.pos += 2; prefix = ""; isAtomic = true; }
		else if(this.startsWith("?<")) {
			this.pos += 2;
			const name = this.readUntil(">");
			if(!/^[a-zA-Z][a-zA-Z0-9]*$/.test(name)) { throw this.error("Illegal group name"); }
			if(this.groupNames.has(name)) { throw this.error("Named capturing group <"+name+"> is already defined"); }
			prefix = "(?<g"+(++this.groupCount)+">";
			this.groupNames.set(name, this.groupCount);
		}else {
			// flags for this group only, like (?i:...)
			this.pos++;
			const spec = this.readUntil(":");
			const match = /^([imsxduU]*)(?:-([imsxduU]+))?$/.exec(spec);
			if(match == null) { throw this.error("Unknown inline modifier"); }
			const ignoreCaseBefore = this.flags.i;
			this.applyFlags(match[1], match[2]);
			prefix = (this.flags.i === ignoreCaseBefore) ? "(?:" : (this.flags.i ? "(?i:" : "(?-i:");
		}

		const topLevelBefore = this.isTopLevel;
		this.isTopLevel = false;
		const content = this.alternatives();
		this.isTopLevel = topLevelBefore;
		this.flags = outerFlags;

		if(this.isEnd()) { throw this.error("Unclosed group"); }
		this.pos++;

		return isAtomic ? this.atomic(content) : prefix + content + ")";
	}

	/******************************************************************************************************
	 * Handles everything after a backslash.
	 ******************************************************************************************************/
	escape(isInClass) {

		if(this.isEnd()) { throw this.error("Unexpected internal error"); }
		const char = this.chars[this.pos++];

		if(SHORTHANDS[char] !== undefined) { return SHORTHANDS[char]; }

		switch(char) {
			case "t": return "\\t";
			case "n": return "\\n";
			case "r": return "\\r";
			case "f": return "\\f";
			case "a": return "\\u{7}";
			case "e": return "\\u{1b}";
			case "c": return RegexTranslator.literal( String.fromCodePoint(this.chars[this.pos++].codePointAt(0) ^ 64) );
			case "x": case "u": return this.hexEscape(char);
			case "p": case "P": return this.property(char === "P");
			case "0": {
				const match = /^[0-3]?[0-7]{1,2}/.exec(this.chars.slice(this.pos, this.pos + 3).join(""));
				if(match == null) { throw this.error("Illegal octal escape sequence"); }
				this.pos += match[0].length;
				return "\\u{"+parseInt(match[0], 8).toString(16)+"}";
			}
			default: break;
		}

		if(!isInClass) {
			switch(char) {
				case "b": return "(?:(?<=[\\p{L}\\p{M}\\p{Nd}_])(?![\\p{L}\\p{M}\\p{Nd}_])|(?<![\\p{L}\\p{M}\\p{Nd}_])(?=[\\p{L}\\p{M}\\p{Nd}_]))";
				case "B": return "(?:(?<=[\\p{L}\\p{M}\\p{Nd}_])(?=[\\p{L}\\p{M}\\p{Nd}_])|(?<![\\p{L}\\p{M}\\p{Nd}_])(?![\\p{L}\\p{M}\\p{Nd}_]))";
				case "A": return "(?<![\\s\\S])";
				case "z": return "(?![\\s\\S])";
				case "Z": return RegexTranslator.END_BEFORE_LINE_BREAK;
				case "R": return "(?:\\r\\n|[\\n\\u{b}\\f\\r\\u{85}\\u{2028}\\u{2029}])";
				case "Q": return this.quote();
				case "k": {
					if(this.chars[this.pos++] !== "<") { throw this.error("\\k is not followed by '<' for named capturing group"); }
					const name = this.readUntil(">");
					if(!this.groupNames.has(name)) { throw this.error("named capturing group <"+name+"> does not exist"); }
					return "\\k<g"+this.groupNames.get(name)+">";
				}
				default: break;
			}

			if(/[1-9]/.test(char)) {
				// takes as many digits as there are groups
				let number = parseInt(char, 10);
				while(/[0-9]/.test(this.peek() ?? "") && number * 10 + parseInt(this.peek(), 10) <= this.totalGroups) {
					number = number * 10 + parseInt(this.chars[this.pos++], 10);
				}
				// a reference to a group that does not exist never matches
				return (number > this.totalGroups) ? "(?!)" : "\\k<g"+number+">";
			}
		}

		if(/[a-zA-Z]/.test(char)) { throw this.error("Illegal/unsupported escape sequence"); }
		return RegexTranslator.literal(char);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	hexEscape(type) {

		if(type === "x" && this.peek() === "{") {
			this.pos++;
			return "\\u{"+this.readUntil("}")+"}";
		}

		const length = (type === "x") ? 2 : 4;
		const hex = this.chars.slice(this.pos, this.pos + length).join("");
		if(!(new RegExp("^[0-9a-fA-F]{"+length+"}$")).test(hex)) {
			throw this.error((type === "x") ? "Illegal hexadecimal escape sequence" : "Illegal Unicode escape sequence");
		}
		this.pos += length;
		return "\\u{"+hex+"}";
	}

	/******************************************************************************************************
	 * Everything between \Q and \E is plain text.
	 ******************************************************************************************************/
	quote() {
		const literals = [];
		while(!this.isEnd() && !this.startsWith("\\E")) { literals.push( RegexTranslator.literal(this.chars[this.pos++]) ); }
		if(!this.isEnd()) { this.pos += 2; }

		// read by quantified(), which steps back by one
		this.pos++;
		this.quoteTail = literals.pop() ?? "";
		this.quoteHead = literals.join("");
		return "";
	}

	/******************************************************************************************************
	 * Handles \p{...} and \P{...}.
	 ******************************************************************************************************/
	property(isNegated) {

		let name;
		if(this.peek() === "{") { this.pos++; name = this.readUntil("}"); }
		else { name = this.chars[this.pos++]; }

		if(Object.hasOwn(POSIX_CLASSES, name)) {
			return isNegated ? "[^"+POSIX_CLASSES[name]+"]" : POSIX_CLASSES[name];
		}

		let property = name.replace(/^Is/, "").replace(/^(general_category|gc)=/i, "").replace(/^(script|sc)=/i, "Script=");
		if(Object.hasOwn(BINARY_PROPERTIES, property.toUpperCase())) { property = BINARY_PROPERTIES[property.toUpperCase()]; }

		for(const candidate of [property, "Script="+property]) {
			const result = (isNegated ? "\\P{" : "\\p{")+candidate+"}";
			try {
				new RegExp(result, "v");
				return result;
			}catch(e) { /* try next */ }
		}
		throw this.error("Unknown character property name {"+name+"}");
	}

	/******************************************************************************************************
	 * Handles everything after "[" until the matching "]".
	 ******************************************************************************************************/
	characterClass() {

		let isNegated = false;
		if(this.peek() === "^") { isNegated = true; this.pos++; }

		const operands = [];
		let current = "";
		let isFirst = true;

		while(true) {

			if(this.isEnd()) { throw this.error("Unclosed character class"); }

			if(this.flags.x && /\s/.test(this.peek())) { this.pos++; continue; }

			const char = this.chars[this.pos++];
			if(char === "]" && !isFirst) { break; }
			isFirst = false;

			if(char === "&" && this.peek() === "&") {
				while(this.peek() === "&") { this.pos++; }
				if(current !== "") { operands.push(current); }
				current = "";
				continue;
			}

			if(char === "[") { current += this.characterClass(); continue; }

			let item;
			if(char === "\\") {
				if(this.peek() === "Q") {
					this.pos++;
					while(!this.isEnd() && !this.startsWith("\\E")) { current += RegexTranslator.literal(this.chars[this.pos++]); }
					this.pos += 2;
					continue;
				}
				item = this.escape(true);
			}else {
				item = RegexTranslator.literal(char);
			}

			//---------------------------------
			// Range
			const isSingle = !item.startsWith("[") && !/^\\[pP]/.test(item);
			if(isSingle && this.peek() === "-" && this.peek(1) !== "]" && this.peek(1) !== "[" && this.peek(1) !== undefined) {
				this.pos++;
				const next = this.chars[this.pos++];
				const end = (next === "\\") ? this.escape(true) : RegexTranslator.literal(next);
				current += item+"-"+end;
				continue;
			}

			current += item;
		}

		if(current !== "") { operands.push(current); }

		const content = (operands.length === 1) ? operands[0] : operands.map(operand => "["+operand+"]").join("&&");
		return (isNegated ? "[^" : "[") + content + "]";
	}
}

/**************************************************************************************************************
 * Counterpart of java.util.regex.Pattern.
 **************************************************************************************************************/
export class Pattern {

	static CASE_INSENSITIVE = 2;
	static COMMENTS = 4;
	static MULTILINE = 8;
	static DOTALL = 32;

	static cache = new Map();

	/******************************************************************************************************
	 * Throws an error if the browser is too old, instead of "Invalid flags supplied to RegExp constructor".
	 ******************************************************************************************************/
	static checkSupport(translated) {
		const isSupported = (expression, regexFlags) => {
			try { new RegExp(expression, regexFlags); return true; }catch{ return false; }
		};
		if(!isSupported("a", "v")) {
			throw new IllegalStateException("This browser is too old for queries. Needed is at least Chrome 112, Edge 112, Firefox 116 or Safari 17.");
		}
		if(/\(\?-?i:/.test(translated) && !isSupported("(?i:a)", "v")) {
			throw new IllegalStateException("This browser does not support '(?i)' in the middle of a regular expression."
					+" Needed is at least Chrome 125, Edge 125, Firefox 132 or Safari 26. Use '(?i)' at the start of the expression instead.");
		}
	}

	constructor(source, flags) {

		this.source = source;

		const translator = new RegexTranslator(source, {
			  i: (flags & Pattern.CASE_INSENSITIVE) !== 0
			, m: (flags & Pattern.MULTILINE) !== 0
			, s: (flags & Pattern.DOTALL) !== 0
			, x: (flags & Pattern.COMMENTS) !== 0
		});
		translator.isTopLevel = true;
		translator.globalIgnoreCase = (flags & Pattern.CASE_INSENSITIVE) !== 0;

		const translated = translator.translate();
		const jsFlags = translator.globalIgnoreCase ? "vi" : "v";
		this.groups = translator.groupCount;
		this.groupNames = translator.groupNames;

		try {
			this.regexFind = new RegExp(translated, jsFlags+"g");
			this.regexMatches = new RegExp("^(?:"+translated+")$", jsFlags);
		}catch(e) {
			Pattern.checkSupport(translated);
			throw new PatternSyntaxException(e.message+"\n"+source);
		}
	}

	static compile(source, flags = 0) {
		const key = flags+":"+source;
		let pattern = Pattern.cache.get(key);
		if(pattern === undefined) {
			pattern = new Pattern(source, flags);
			if(Pattern.cache.size > 500) { Pattern.cache.clear(); }
			Pattern.cache.set(key, pattern);
		}
		return pattern;
	}

	matcher(text) { return new Matcher(this, text); }
	pattern() { return this.source; }
	toString() { return this.source; }
}

/**************************************************************************************************************
 * Counterpart of java.util.regex.Matcher.
 **************************************************************************************************************/
export class Matcher {

	match = null;
	position = 0;

	constructor(pattern, text) {
		this.regex = pattern;
		this.text = text;
	}

	/** Searches the next occurrence. */
	find() {
		if(this.position > this.text.length) { this.match = null; return false; }

		const regex = this.regex.regexFind;
		regex.lastIndex = this.position;
		this.match = regex.exec(this.text);
		if(this.match == null || this.match.index < this.position) {
			this.match = null;
			this.position = this.text.length + 1;
			return false;
		}

		const end = this.match.index + this.match[0].length;
		// do not find the same empty text again, continue after the whole character(emojis have the length 2)
		this.position = (this.match[0].length === 0) ? end + ((this.text.codePointAt(end) > 0xFFFF) ? 2 : 1) : end;
		return true;
	}

	/** Checks if the whole text matches the expression. */
	matches() {
		this.match = this.regex.regexMatches.exec(this.text);
		return this.match != null;
	}

	/** Returns the text of the group, null if the group did not match anything. */
	group(group = 0) {
		if(this.match == null) { throw new IllegalStateException("No match found"); }
		if(group === 0) { return this.match[0]; }
		if(typeof group === "string") {
			if(!this.regex.groupNames.has(group)) { throw new IndexOutOfBoundsException("No group with name <"+group+">"); }
			group = this.regex.groupNames.get(group);
		}
		if(group < 0 || group > this.regex.groups) { throw new IndexOutOfBoundsException("No group "+group); }
		return this.match.groups["g"+group] ?? null;
	}

	groupCount() { return this.regex.groups; }
	start() { return this.match.index; }
	end() { return this.match.index + this.match[0].length; }

	reset() {
		this.match = null;
		this.position = 0;
		return this;
	}

	replaceAll(replacement) { return this.replace(replacement, false); }
	replaceFirst(replacement) { return this.replace(replacement, true); }

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	replace(replacement, onlyFirst) {
		this.reset();
		let result = "";
		let last = 0;
		while(this.find()) {
			result += this.text.substring(last, this.start()) + this.expand(replacement);
			last = this.end();
			if(onlyFirst) { break; }
		}
		return result + this.text.substring(last);
	}

	/******************************************************************************************************
	 * Inserts the groups into the replacement: $1, ${name}, and \$ for a plain dollar.
	 ******************************************************************************************************/
	expand(replacement) {
		let result = "";
		for(let i = 0; i < replacement.length; i++) {
			const char = replacement.charAt(i);

			if(char === "\\") {
				if(++i === replacement.length) { throw new IllegalStateException("character to be escaped is missing"); }
				result += replacement.charAt(i);
			}else if(char === "$") {
				const rest = replacement.substring(i + 1);
				const named = /^\{([^}]*)\}/.exec(rest);
				if(named != null) {
					result += this.group(named[1]) ?? "";
					i += named[0].length;
				}else if(/^\d/.test(rest)) {
					let digits = rest.charAt(0);
					while(/\d/.test(rest.charAt(digits.length)) && parseInt(digits + rest.charAt(digits.length), 10) <= this.regex.groups) {
						digits += rest.charAt(digits.length);
					}
					result += this.group(parseInt(digits, 10)) ?? "";
					i += digits.length;
				}else {
					throw new IllegalStateException("Illegal group reference");
				}
			}else {
				result += char;
			}
		}
		return result;
	}
}

/**************************************************************************************************************
 * Counterparts of the methods of java.lang.String that take a regular expression.
 **************************************************************************************************************/
export class JavaRegex {

	static matches(text, regex) { return Pattern.compile(regex).matcher(text).matches(); }
	static replaceAll(text, regex, replacement) { return Pattern.compile(regex).matcher(text).replaceAll(replacement); }
	static replaceFirst(text, regex, replacement) { return Pattern.compile(regex).matcher(text).replaceFirst(replacement); }

	/** Splits the text and returns an array. Empty texts at the end are removed. */
	static split(text, regex) {

		const result = [];
		const matcher = Pattern.compile(regex).matcher(text);
		let last = 0;
		while(matcher.find()) {
			// an empty match at the beginning does not create an empty text
			if(matcher.end() === 0) { continue; }
			result.push(text.substring(last, matcher.start()));
			last = matcher.end();
		}

		if(last === 0) { return [text]; }

		result.push(text.substring(last));
		while(result.length > 0 && result[result.length - 1] === "") { result.pop(); }
		return result;
	}
}
