/**************************************************************************************************************
 * Reads Java and JavaScript files as a list of tokens, so that both can be compared: classes, methods,
 * strings, numbers and assertions. Comments are never part of the tokens.
 *
 * Every token is { type, value }, whereas type is one of: name, string, number, punctuation, other
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { tokenizer } from "acorn";

const JAVA_ESCAPES = { b: "\b", s: " ", t: "\t", n: "\n", f: "\f", r: "\r", '"': '"', "'": "'", "\\": "\\", "\n": "" };

function unescapeJava(text) {
	return text.replace(/\\(u+([0-9a-fA-F]{4})|[0-3]?[0-7]{1,2}|[^])/g, (all, code, hex) => {
		if(hex !== undefined) { return String.fromCharCode(parseInt(hex, 16)); }
		if(/^[0-7]+$/.test(code)) { return String.fromCharCode(parseInt(code, 8)); }
		if(!(code in JAVA_ESCAPES)) { throw new Error("Unknown escape sequence: "+all); }
		return JAVA_ESCAPES[code];
	});
}

/**************************************************************************************************************
 * The value of a text block, see chapter 3.10.6 of the Java Language Specification: common white space in front
 * of the lines and white space at the end of the lines is not a part of the text.
 **************************************************************************************************************/
function readTextBlock(raw) {
	const lines = raw.substring(raw.indexOf("\n")+1).split("\n");
	const last = lines.length-1;
	const relevant = lines.filter((line, index) => line.trim() !== "" || index === last);
	const indentation = Math.min(...relevant.map(line => line.match(/^[ \t\f]*/)[0].length));
	return unescapeJava(lines.map(line => (line.trim() === "") ? "" : line.substring(indentation).replace(/[ \t\f]+$/, "")).join("\n"));
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function readJava(source) {
	source = source.replaceAll("\r\n", "\n");
	const tokens = [];
	const pattern = /\s+|\/\/[^\n]*|\/\*[^]*?\*\/|"""((?:[^\\]|\\[^])*?)"""|"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.[0-9a-fA-F]*)+)'|(0[xX][\da-fA-F_]+[lL]?|0[bB][01_]+[lL]?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?[lLfFdD]?)|([A-Za-z_$][\w$]*)|([^])/gy;

	let position = 0;
	while(position < source.length) {
		pattern.lastIndex = position;
		const match = pattern.exec(source);
		position = pattern.lastIndex;

		if(match[1] !== undefined) { tokens.push({ type: "string", value: readTextBlock(match[1]) }); }
		else if(match[2] !== undefined) { tokens.push({ type: "string", value: unescapeJava(match[2]) }); }
		else if(match[3] !== undefined) { tokens.push({ type: "string", value: unescapeJava(match[3]) }); }
		else if(match[4] !== undefined) {
			const isHex = /^0[xX]/.test(match[4]);
			tokens.push({ type: "number", value: Number(match[4].replaceAll("_", "").replace(isHex ? /[lL]$/ : /[lLfFdD]$/, "")) });
		}
		else if(match[5] !== undefined) { tokens.push({ type: "name", value: match[5] }); }
		else if(match[6] !== undefined) { tokens.push({ type: "punctuation", value: match[6] }); }
	}
	return tokens;
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function readJavaScript(source) {
	const tokens = [];
	for(const token of tokenizer(source, { ecmaVersion: "latest", sourceType: "module" })) {
		const text = source.substring(token.start, token.end);
		if(token.type.label === "string" || token.type.label === "template") { tokens.push({ type: "string", value: token.value }); }
		else if(token.type.label === "num") { tokens.push({ type: "number", value: Number(token.value) }); }
		else if(token.type.label === "name" || token.type.keyword) { tokens.push({ type: "name", value: text }); }
		else if(token.type.label === "privateId" || token.type.label === "regexp" || token.type.label === "`") { tokens.push({ type: "other", value: text }); }
		// operators like && and => are split, to have the same tokens as in Java
		else { for(const character of text) { tokens.push({ type: "punctuation", value: character }); } }
	}
	return tokens;
}

/**************************************************************************************************************
 * Returns the methods of the first class in the tokens, including constructors.
 *
 * @returns {{ name: string, annotations: string[], tokens: object[] }[]} the tokens are the ones of the body
 **************************************************************************************************************/
export function readMethods(tokens) {
	const methods = [];
	let depth = 0;
	let header = [];
	let current = null;

	for(const token of tokens) {
		const isBracket = value => token.type === "punctuation" && token.value === value;

		if(isBracket("}")) { depth--; }
		if(depth === 1 && isBracket("}") && current !== null) { methods.push(current); current = null; header = []; continue; }
		if(depth >= 2) {
			if(current !== null) { current.tokens.push(token); }
			if(isBracket("{")) { depth++; }
			continue;
		}

		if(isBracket("{")) {
			depth++;
			if(depth === 2) { current = readHeader(header); }
			if(depth === 1) { header = []; }
			continue;
		}
		if(isBracket(";") || isBracket("}")) { header = []; continue; }
		header.push(token);
	}
	// initializers of fields, static blocks and nested classes have no name
	return methods.filter(method => method.name !== null);
}

function readHeader(header) {
	const annotations = [];
	const rest = [];
	for(let i = 0; i < header.length; i++) {
		if(header[i].value === "@" && header[i].type === "punctuation") {
			annotations.push(header[++i].value);
			if(header[i+1]?.value === "(") {
				let depth = 0;
				do {
					i++;
					if(header[i].value === "(") { depth++; }
					if(header[i].value === ")") { depth--; }
				}while(depth > 0);
			}
			continue;
		}
		rest.push(header[i]);
	}
	const bracket = rest.findIndex(token => token.type === "punctuation" && token.value === "(");
	const isMethod = bracket > 0 && rest[bracket-1].type === "name"
					&& !rest.slice(0, bracket).some(token => token.value === "=" || token.value === "class" || token.value === "enum");
	return { name: isMethod ? rest[bracket-1].value : null, annotations, tokens: [] };
}

/**************************************************************************************************************
 * Returns all strings of the tokens. Strings that are connected with "+" are one string.
 **************************************************************************************************************/
export function getStrings(tokens) {
	const strings = [];
	const relevant = tokens.filter(token => !(token.type === "other" && token.value === "`"));
	relevant.forEach((token, index) => {
		if(token.type !== "string") { return; }
		if(relevant[index-1]?.value === "+" && relevant[index-2]?.type === "string") { strings[strings.length-1] += token.value; }
		else { strings.push(token.value); }
	});
	return strings;
}

/**************************************************************************************************************
 * Returns all calls of assert methods, with the texts and numbers of their parameters.
 *
 * @returns {{ name: string, literals: (string|number)[] }[]}
 **************************************************************************************************************/
export function getAssertions(tokens) {
	const assertions = [];
	tokens.forEach((token, index) => {
		if(token.type !== "name" || !/^assert[A-Z]/.test(token.value) || tokens[index+1]?.value !== "(") { return; }
		const parameters = [];
		let depth = 0;
		for(let i = index+1; i < tokens.length; i++) {
			if(tokens[i].type === "punctuation" && "([{".includes(tokens[i].value)) { depth++; }
			if(tokens[i].type === "punctuation" && ")]}".includes(tokens[i].value)) { depth--; }
			if(depth === 0) { break; }
			parameters.push(tokens[i]);
		}
		const literals = [...getStrings(parameters), ...parameters.filter(({ type }) => type === "number").map(({ value }) => value)
						, ...parameters.filter(({ type, value }) => type === "name" && /^(true|false|null)$/.test(value)).map(({ value }) => value)];
		assertions.push({ name: token.value, literals });
	});
	return assertions;
}
