/**************************************************************************************************************
 * The syntax highlighting for CodeMirror 5, see hightlight_cfwquery.js in the Java project.
 *
 *   comment      # comment, block comments and everything in the commands comment and off
 *   keyword      commands with the pipe in front of them, and the words AND, OR and NOT
 *   builtin      the command source with its pipe, and the name of the source
 *   def          functions
 *   string       "text", 'text' and `text`
 *   variable-2   parameters like $name$, also inside of strings
 *   number, atom (true, false, null), operator
 *
 * The parts of a query are colored like in the Java project, the colors are defined in darkarmament.css.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWQueryMode {

	static NAME = "cfwquery";

	/** the theme for CodeMirror, see darkarmament.css */
	static THEME = "darkarmament";

	/** a placeholder like $name$ */
	static PARAMETER = /^\$[^$\s'"`|]+\$/;

	/******************************************************************************************************
	 * Adds the mode to CodeMirror, if it has not been done before.
	 ******************************************************************************************************/
	static register(CodeMirror) {
		if(CodeMirror.modes?.[CFWQueryMode.NAME] === undefined) {
			CodeMirror.defineMode(CFWQueryMode.NAME, () => CFWQueryMode.createMode());
			CodeMirror.defineMIME("text/x-cfwquery", CFWQueryMode.NAME);
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createMode() {
		return {
			  startState: () => ({
				// what the next word is: "command", "source" or null
				expected: "command"
				// the quote of the current string, strings can have multiple lines
				, quote: null
				// "block" or "command"
				, comment: null
			})
			, token: CFWQueryMode.token
			, lineComment: "#"
			, blockCommentStart: "/*"
			, blockCommentEnd: "*/"
		};
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static token(stream, state) {

		//------------------------------
		// Inside of a comment or a string
		if(state.comment === "block") {
			if(stream.skipTo("*/")) { stream.match("*/"); state.comment = null; }
			else { stream.skipToEnd(); }
			return "comment";
		}
		if(state.comment === "command") {
			if(stream.peek() !== "|") {
				if(!stream.skipTo("|")) { stream.skipToEnd(); }
				return "comment";
			}
			state.comment = null;
		}
		if(state.quote !== null) { return CFWQueryMode.tokenString(stream, state); }

		//------------------------------
		// Whitespaces, Comments & Strings
		if(stream.eatSpace()) { return null; }
		if(stream.match("/*")) { state.comment = "block"; return "comment"; }

		const char = stream.peek();
		if(char === "#") { stream.skipToEnd(); return "comment"; }
		if(char === '"' || char === "'" || char === "`") {
			stream.next();
			state.quote = char;
			state.expected = null;
			// a parameter directly after the quote has its own color
			return stream.match(CFWQueryMode.PARAMETER, false) ? "string" : CFWQueryMode.tokenString(stream, state);
		}

		//------------------------------
		// Next Command or Query
		if(char === "|" || char === ";") {
			stream.next();
			state.expected = "command";
			if(char === ";") { return "operator"; }

			// the pipe has the same color as the command
			if(stream.match(/^\s*(source|src)(?![\w.-])/i, false)) { return "builtin"; }
			return stream.match(/^\s*(comment|off)(?![\w.-])/i, false) ? "comment" : "keyword";
		}

		//------------------------------
		// Parameters & Numbers
		if(stream.match(CFWQueryMode.PARAMETER)) { state.expected = null; return "variable-2"; }
		if(stream.match(/^-?\d+(\.\d+)?/)) { state.expected = null; return "number"; }

		//------------------------------
		// Words
		const match = stream.match(/^[\p{L}_@][\p{L}\p{N}_@.-]*/u);
		if(match) {
			const word = match[0].toLowerCase();
			const expected = state.expected;
			state.expected = null;

			if(expected === "command") {
				if(word === "comment" || word === "off") { state.comment = "command"; return "comment"; }
				if(word === "source" || word === "src") { state.expected = "source"; return "builtin"; }
				return "keyword";
			}
			if(expected === "source") { return "builtin"; }
			if(stream.peek() === "(") { return "def"; }
			if(["and", "or", "not"].includes(word)) { return "keyword"; }
			if(["true", "false", "null"].includes(word)) { return "atom"; }
			return "variable";
		}

		//------------------------------
		// Everything else
		stream.next();
		state.expected = null;
		return /[=<>!~+*/%^&-]/.test(char) ? "operator" : null;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static tokenString(stream, state) {

		if(stream.match(CFWQueryMode.PARAMETER)) { return "variable-2"; }

		while(!stream.eol()) {
			const char = stream.next();
			if(char === "\\") { stream.next(); continue; }
			if(char === state.quote) { state.quote = null; break; }
			if(stream.match(CFWQueryMode.PARAMETER, false)) { break; }
		}
		return "string";
	}

	/******************************************************************************************************
	 * Shows a query with colors, without an editor. Used for the examples in the manual.
	 * The query is always added as text. The element gets the class of the theme.
	 ******************************************************************************************************/
	static highlight(element, query, CodeMirror) {

		element.textContent = "";
		if(CodeMirror?.StringStream === undefined) { element.textContent = query; return; }

		element.classList.add("cm-s-"+CFWQueryMode.THEME);
		const mode = CFWQueryMode.createMode();
		const state = mode.startState();
		query.split("\n").forEach((line, index) => {
			if(index > 0) { element.append("\n"); }
			const stream = new CodeMirror.StringStream(line, 4);
			while(!stream.eol()) {
				const style = mode.token(stream, state);
				if(style === null) { element.append(stream.current()); }
				else {
					const span = document.createElement("span");
					span.className = "cm-"+style;
					span.textContent = stream.current();
					element.append(span);
				}
				stream.start = stream.pos;
			}
		});
	}
}
