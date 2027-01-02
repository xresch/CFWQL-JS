/**************************************************************************************************************
 * Reads HTML and XML with the parser of the browser(DOMParser) and converts it to JSON.
 * The parser does not execute scripts and does not load images or other files.
 *
 * Contains the counterparts of the classes CFWHTML and CFWXML of the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonArray, JsonObject } from "../gson/Gson.js";
import { CFWLog } from "./CFWLog.js";

const NODE_ELEMENT = 1;
const NODE_TEXT = 3;
const NODE_CDATA = 4;

function parseDocument(text, type) {
	if(typeof globalThis.DOMParser === "undefined") {
		throw new Error("Reading HTML or XML needs a browser: DOMParser is not available.");
	}
	return new globalThis.DOMParser().parseFromString(text, type);
}

/** Replaces line breaks and tabs, removes blanks at the beginning and the end. */
function cleanText(text) { return (text ?? "").replace(/\n|\r\n|\t/g, " ").trim(); }

/**************************************************************************************************************
 * Creates the rows for a list of elements. This part is the same for HTML and XML.
 **************************************************************************************************************/
class ElementConverter {

	constructor(getName, getText, getAttributes, doFlat) {
		this.getName = getName;
		this.getText = getText;
		this.getAttributes = getAttributes;
		this.doFlat = doFlat;
	}

	convert(parentKey, nodes, result) {

		//----------------------------------
		// Uses an own stack instead of recursion, so that deeply nested elements are not a problem.
		// Children are handled directly after their parent.
		const stack = [{ prefix: this.toPrefix(parentKey), nodes: nodes, index: 0, result: result, counts: this.countNames(nodes) }];

		while(stack.length > 0) {

			const level = stack[stack.length - 1];
			if(level.index === level.nodes.length) { stack.pop(); continue; }

			const node = level.nodes[level.index++];
			const row = new JsonObject();
			const attributes = new JsonObject();

			//----------------------------------
			// CDATA
			if(node.nodeType === NODE_CDATA) {
				row.addProperty("tag", "cdata");
				row.addProperty("key", level.prefix+".cdata");
				row.addProperty("text", cleanText(node.nodeValue));
				row.add("attributes", attributes);
				level.result.add(row);
				continue;
			}
			if(node.nodeType !== NODE_ELEMENT) { continue; }

			//----------------------------------
			// Unique key: elements get an index if there are others with the same name
			const name = this.getName(node);
			const count = level.counts.get(name);
			let key = level.prefix + name;
			if(count.total > 1) { key += "["+(count.next++)+"]"; }

			row.addProperty("tag", name);
			row.addProperty("key", key);
			row.addProperty("text", this.getText(node));
			row.add("attributes", attributes);
			for(const attribute of this.getAttributes(node)) { attributes.addProperty(attribute.name, attribute.value); }
			level.result.add(row);

			//----------------------------------
			// Children
			if(node.childNodes.length > 0) {
				let childResult = level.result;
				if(!this.doFlat) {
					childResult = new JsonArray();
					row.add("children", childResult);
				}
				const children = [...node.childNodes];
				stack.push({ prefix: this.toPrefix(key), nodes: children, index: 0, result: childResult, counts: this.countNames(children) });
			}
		}
	}

	toPrefix(parentKey) { return (parentKey == null || parentKey === "") ? "" : parentKey+"."; }

	countNames(nodes) {
		const counts = new Map();
		for(const node of nodes) {
			if(node.nodeType !== NODE_ELEMENT) { continue; }
			const name = this.getName(node);
			if(!counts.has(name)) { counts.set(name, { total: 0, next: 0 }); }
			counts.get(name).total++;
		}
		return counts;
	}
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class CFWXML {

	static logger = CFWLog.getLogger("CFWXML");

	/** Throws an exception if the text is not valid XML. */
	static parseOrThrow(xmlString) {
		const document = parseDocument((xmlString ?? "").trim(), "application/xml");
		const error = document.getElementsByTagName("parsererror")[0];
		if(error !== undefined) { throw new Error(cleanText(error.textContent)); }
		return document;
	}

	/** Returns true if the text is valid XML, never adds a message. */
	static isWellFormed(xmlString) {
		try {
			CFWXML.parseOrThrow(xmlString);
			return true;
		}catch(e) {
			return false;
		}
	}

	/** Returns null and adds an error message if the text is not valid XML. */
	static parseToDocument(xmlString) {
		try {
			return CFWXML.parseOrThrow(xmlString);
		}catch(e) {
			new CFWLog(CFWXML.logger).severe("Error while parsing XML: "+e.message, e);
			return null;
		}
	}

	static convertDocumentToJson(document, keyPrefix, doFlat) {

		const result = new JsonArray();
		if(document == null) { return result; }

		const converter = new ElementConverter(
			  node => node.nodeName
			, node => (node.firstChild?.nodeType === NODE_TEXT) ? cleanText(node.firstChild.nodeValue) : ""
			// sorted by name, like the attributes in Java
			, node => [...node.attributes].sort((a, b) => (a.name < b.name) ? -1 : 1)
			, doFlat);
		converter.convert(keyPrefix, [...document.childNodes], result);
		return result;
	}
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class CFWHTML {

	/** Elements that start on a new line, needed to separate the words of a text. */
	static BLOCK_ELEMENTS = new Set(("html head body frameset script noscript style meta link title frame noframes section nav aside hgroup header footer"
		+" p h1 h2 h3 h4 h5 h6 ul ol pre div blockquote hr address figure figcaption form fieldset ins del dl dt dd li table caption"
		+" thead tfoot tbody colgroup col tr th td video audio canvas details menu plaintext template article main svg math center"
		+" dir applet marquee listing").split(" "));

	/** The content of these elements is not text. */
	static DATA_ELEMENTS = new Set(["script", "style"]);

	static parseToDocument(htmlString) { return parseDocument(htmlString ?? "", "text/html"); }

	static convertDocumentToJson(document, prefix, doFlat) {
		const result = new JsonArray();
		if(document != null) {
			const converter = new ElementConverter(node => node.localName, node => cleanText(CFWHTML.ownText(node)), node => [...node.attributes], doFlat);
			converter.convert(prefix, [...document.children], result);
		}
		return result;
	}

	/******************************************************************************************************
	 * Creates one record for every row of every table.
	 ******************************************************************************************************/
	static extractTablesAsJsonArray(document) {

		const result = new JsonArray();
		if(document == null) { return result; }

		let tableIndex = 0;
		for(const table of document.getElementsByTagName("table")) {

			const headers = [...table.getElementsByTagName("th")].map(CFWHTML.text);

			const attributes = new JsonObject();
			for(const attribute of table.attributes) { attributes.addProperty(attribute.name, attribute.value); }

			for(const row of table.getElementsByTagName("tr")) {
				const record = new JsonObject();
				const data = new JsonObject();
				record.addProperty("tableindex", tableIndex);
				record.add("attributes", attributes);
				record.add("data", data);

				let columnIndex = 0;
				for(const cell of row.getElementsByTagName("td")) {
					const columnName = (columnIndex < headers.length) ? headers[columnIndex] : "column-"+columnIndex;
					data.addProperty(columnName, CFWHTML.text(cell));
					columnIndex++;
				}
				result.add(record);
			}
			tableIndex++;
		}
		return result;
	}

	/******************************************************************************************************
	 * Text of the element without the text of its children, multiple blanks are combined.
	 ******************************************************************************************************/
	static ownText(element) {
		if(CFWHTML.DATA_ELEMENTS.has(element.localName)) { return ""; }
		let result = "";
		for(const node of element.childNodes) {
			if(node.nodeType === NODE_TEXT) { result = CFWHTML.appendText(result, node); }
			else if(node.localName === "br" && !result.endsWith(" ")) { result += " "; }
		}
		return result.trim();
	}

	/******************************************************************************************************
	 * Text of the element and all its children. Separates the text of block elements with blanks.
	 ******************************************************************************************************/
	static text(element) {

		let result = "";
		const isBlock = node => node.nodeType === NODE_ELEMENT && CFWHTML.BLOCK_ELEMENTS.has(node.localName);
		const separate = () => { if(result.length > 0 && !result.endsWith(" ")) { result += " "; } };

		const visit = node => {
			if(node.nodeType === NODE_TEXT) { result = CFWHTML.appendText(result, node); return; }
			if(node.nodeType !== NODE_ELEMENT || CFWHTML.DATA_ELEMENTS.has(node.localName)) { return; }

			if(isBlock(node) || node.localName === "br") { separate(); }
			for(const child of node.childNodes) { visit(child); }
			if(isBlock(node) && node.nextSibling != null && !isBlock(node.nextSibling)) { separate(); }
		};
		visit(element);
		return result.trim();
	}

	static appendText(result, textNode) {
		if(textNode.parentNode?.closest?.("pre, textarea") != null) { return result + textNode.nodeValue; }
		const text = textNode.nodeValue.replace(/[ \t\n\f\r]+/g, " ");
		return result + (((result === "" || result.endsWith(" ")) && text.startsWith(" ")) ? text.substring(1) : text);
	}
}
