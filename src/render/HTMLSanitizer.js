/**************************************************************************************************************
 * Creates elements out of HTML texts of this library: the manual pages and the descriptions of commands,
 * functions and sources. Results of queries are never handled as HTML.
 *
 * The texts are part of the build, so this is only a second line of defense: whatever is in the HTML, only
 * known elements and attributes without any scripts can get into the page.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { RenderUtils } from "./RenderUtils.js";

export class HTMLSanitizer {

	static ELEMENTS = new Set(["a", "b", "blockquote", "br", "caption", "code", "dd", "div", "dl", "dt", "em", "h1", "h2", "h3", "h4", "h5", "h6"
		, "hr", "i", "kbd", "li", "ol", "p", "pre", "small", "span", "strong", "sub", "sup", "table", "tbody", "td", "th", "thead", "tr", "u", "ul"]);

	/** Elements that are removed together with their content. Of all the others, the content is kept. */
	static REMOVED = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math", "head", "title", "textarea", "select"]);

	static ATTRIBUTES = new Set(["class", "title", "colspan", "rowspan", "data-manual-type", "data-manual-name"]);

	/******************************************************************************************************
	 * @return DocumentFragment that can be added to the page
	 ******************************************************************************************************/
	static toFragment(html) {
		// the created document is inactive: nothing in it is loaded or executed
		const source = new DOMParser().parseFromString(String(html ?? ""), "text/html").body;
		const fragment = document.createDocumentFragment();
		HTMLSanitizer.copyChildren(source, fragment);
		return fragment;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static copyChildren(source, target) {
		for(const node of source.childNodes) {

			if(node.nodeType === 3) { target.append(document.createTextNode(node.data)); continue; }
			if(node.nodeType !== 1) { continue; }

			const name = node.localName.toLowerCase();
			if(HTMLSanitizer.REMOVED.has(name)) { continue; }
			if(!HTMLSanitizer.ELEMENTS.has(name)) { HTMLSanitizer.copyChildren(node, target); continue; }

			const element = document.createElement(name);
			for(const attribute of node.attributes) {
				if(HTMLSanitizer.ATTRIBUTES.has(attribute.name)) { element.setAttribute(attribute.name, attribute.value); }
			}

			// links to other pages of the manual are handled by CFWQueryManual: the files do not exist on the website
			if(name === "a" && node.hasAttribute("data-manual-type")) { element.setAttribute("href", "#"); }
			else if(name === "a") {
				const url = RenderUtils.safeURL(node.getAttribute("href"));
				if(url !== null) {
					element.setAttribute("href", url);
					element.setAttribute("target", "_blank");
					element.setAttribute("rel", "noopener noreferrer");
				}
			}
			HTMLSanitizer.copyChildren(node, element);
			target.append(element);
		}
	}
}
