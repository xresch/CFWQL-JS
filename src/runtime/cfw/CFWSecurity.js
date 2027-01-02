/**************************************************************************************************************
 * Counterpart of the class CFWSecurity of the Java project, limited to what is needed for queries.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWSecurity {

	/** Double quotes are allowed to not mess up JSON strings. */
	static HTML_ESCAPES = [
		  ["&", "&amp;"]
		, ["<", "&lt;"]
		, [">", "&gt;"]
		, ["'", "&#x27;"]
	];

	static ALLOWED_ELEMENTS = new Set([
		  "p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote"
		, "b", "i", "font", "s", "u", "o", "sup", "sub", "ins", "del", "strong", "strike", "tt", "code", "big", "small", "br", "span", "em"
		, "a", "table", "thead", "tbody", "th", "tr", "td"
	]);

	/** Elements that are removed together with everything inside. */
	static REMOVED_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "noscript", "noembed", "noframes", "template", "xmp", "plaintext", "textarea", "title", "select"]);

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static escapeHTMLEntities(string) {
		if(string != null) {
			for(const [char, escaped] of CFWSecurity.HTML_ESCAPES) { string = string.replaceAll(char, escaped); }
		}
		return string;
	}

	static containsSequence(string, ...sequences) {
		return string != null && sequences.some(sequence => string.includes(sequence));
	}

	/******************************************************************************************************
	 * Removes everything from the HTML that is not known to be harmless. Works without a browser.
	 *
	 * Allowed are the common elements for text and tables, with the attributes "class" and "style", "href"
	 * for links(http, https, mailto and relative URLs) and "size" for fonts.
	 *
	 * The Java project uses the OWASP HTML Sanitizer for this, the allowed elements and attributes are the same.
	 ******************************************************************************************************/
	static sanitizeHTML(html) {

		if(html == null) { return null; }

		let result = "";
		let pos = 0;
		const openElements = [];

		while(pos < html.length) {

			const start = html.indexOf("<", pos);
			if(start === -1) { result += CFWSecurity.normalizeText(html.substring(pos)); break; }
			result += CFWSecurity.normalizeText(html.substring(pos, start));

			//---------------------------------
			// Comments, doctype and others
			if(html.startsWith("<!--", start)) {
				const end = html.indexOf("-->", start + 4);
				pos = (end === -1) ? html.length : end + 3;
				continue;
			}
			if(/^<[!?]/.test(html.substring(start, start + 2))) {
				const end = html.indexOf(">", start);
				pos = (end === -1) ? html.length : end + 1;
				continue;
			}

			//---------------------------------
			// Tags
			const tag = /^<(\/?)([a-zA-Z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/.exec(html.substring(start));
			if(tag == null) {
				// an incomplete tag at the end is removed, a single "<" is text
				if(/^<\/?[a-zA-Z]/.test(html.substring(start, start + 3))) { break; }
				result += "&lt;";
				pos = start + 1;
				continue;
			}

			pos = start + tag[0].length;
			const isClosing = tag[1] === "/";
			const name = tag[2].toLowerCase();

			if(CFWSecurity.REMOVED_WITH_CONTENT.has(name)) {
				if(!isClosing) {
					const rest = html.substring(pos);
					const end = rest.search(new RegExp("</"+name+"[\\s/>]", "i"));
					pos = (end === -1) ? html.length : html.indexOf(">", pos + end) + 1;
					if(pos === 0) { pos = html.length; }
				}
				continue;
			}
			if(!CFWSecurity.ALLOWED_ELEMENTS.has(name)) { continue; }

			if(isClosing) {
				const index = openElements.lastIndexOf(name);
				if(index === -1) { continue; }
				while(openElements.length > index) { result += "</"+openElements.pop()+">"; }
				continue;
			}

			const attributes = CFWSecurity.sanitizeAttributes(name, tag[3]);
			// these elements are useless without attributes
			if(attributes === "" && ["a", "font", "span"].includes(name)) { continue; }
			result += "<"+name+attributes+((name === "br") ? " />" : ">");
			if(name !== "br") { openElements.push(name); }
		}

		while(openElements.length > 0) { result += "</"+openElements.pop()+">"; }
		return result;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static sanitizeAttributes(element, attributes) {

		let result = "";
		const expression = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
		for(const match of attributes.matchAll(expression)) {

			const name = match[1].toLowerCase();
			let value = CFWSecurity.decodeText(match[2] ?? match[3] ?? match[4] ?? "");

			if(name === "href" && element === "a") {
				if(!CFWSecurity.isSafeURL(value)) { continue; }
			}else if(name === "style") {
				value = CFWSecurity.sanitizeStyle(value);
				if(value === "") { continue; }
			}else if(name !== "class" && !(name === "size" && element === "font")) {
				continue;
			}
			// the value is already decoded: write exactly what has been checked
			result += " "+name+"=\""+CFWSecurity.escapeHTMLAttribute(value)+"\"";
		}
		return result;
	}

	/** Properties that are harmless: they cannot load anything or place something on top of the page. */
	static ALLOWED_STYLES = new Set(["color", "background-color", "font", "font-family", "font-size", "font-style", "font-variant", "font-weight"
		, "text-align", "text-decoration", "text-indent", "text-transform", "text-overflow", "letter-spacing", "word-spacing", "line-height"
		, "vertical-align", "white-space", "word-break", "overflow-wrap", "direction"
		, "width", "height", "min-width", "min-height", "max-width", "max-height"
		, "margin", "margin-top", "margin-right", "margin-bottom", "margin-left"
		, "padding", "padding-top", "padding-right", "padding-bottom", "padding-left"
		, "border", "border-top", "border-right", "border-bottom", "border-left", "border-color", "border-style", "border-width"
		, "border-radius", "border-collapse", "border-spacing", "list-style-type", "opacity"]);

	static sanitizeStyle(style) {
		const result = [];
		for(const declaration of style.split(";")) {
			const colon = declaration.indexOf(":");
			if(colon === -1) { continue; }
			const property = declaration.substring(0, colon).trim().toLowerCase();
			const value = declaration.substring(colon + 1).trim();
			if(!CFWSecurity.ALLOWED_STYLES.has(property)) { continue; }

			// no backslashes, quotes or line breaks, and only functions that create a color
			if(!/^[a-zA-Z0-9#%.,()\/ !-]+$/.test(value) || value.includes("/*")) { continue; }
			const functions = value.match(/[a-zA-Z-]*\(/g) ?? [];
			if(!functions.every(name => ["rgb(", "rgba(", "hsl(", "hsla("].includes(name.toLowerCase()))) { continue; }

			result.push(property+": "+value);
		}
		return result.join("; ");
	}

	/******************************************************************************************************
	 * Returns true for http, https and mailto, and for URLs without a protocol. Everything that is not
	 * certain is not safe. The URL has to be decoded already.
	 ******************************************************************************************************/
	static isSafeURL(url) {

		const text = String(url).trim();

		// browsers ignore some control characters: "java\nscript:"
		if([...text].some(char => char.charCodeAt(0) < 32 || (char.charCodeAt(0) >= 127 && char.charCodeAt(0) < 160))) { return false; }

		const beginning = /^[^/?#]*/.exec(text)[0];
		if(/&(#|[a-zA-Z])/.test(beginning)) { return false; }

		const colon = beginning.indexOf(":");
		return colon === -1 || ["http", "https", "mailto"].includes(beginning.substring(0, colon).toLowerCase());
	}

	/** Escapes everything that has a meaning in HTML, also usable for attributes. */
	static escapeHTMLAttribute(text) {
		const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&#34;", "'": "&#39;", "`": "&#96;" };
		return String(text ?? "").replace(/[&<>"'`]/g, char => entities[char]);
	}

	/** Text between tags: entities stay entities, everything else is escaped. */
	static normalizeText(text) { return CFWSecurity.escapeHTMLAttribute(CFWSecurity.decodeText(text)); }

	/** Resolves the most important entities, so that they are not escaped twice. */
	static decodeText(text) {
		const names = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: "\u00a0", colon: ":", tab: "\t", newline: "\n" };
		return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));?/gi, (whole, hex, decimal, name) => {
			if(name !== undefined) { return Object.hasOwn(names, name.toLowerCase()) ? names[name.toLowerCase()] : whole; }
			const code = (hex !== undefined) ? parseInt(hex, 16) : parseInt(decimal, 10);
			return (code > 0 && code <= 0x10FFFF) ? String.fromCodePoint(code) : "";
		});
	}
}
