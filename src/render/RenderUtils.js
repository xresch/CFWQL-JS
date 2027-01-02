/**************************************************************************************************************
 * Helpers for the renderers.
 *
 * Everything that comes out of a query is untrusted: it is always added as text, never as HTML.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $, Libraries } from "./Libraries.js";

export class RenderUtils {

	/** Schemes a link is allowed to have. Everything else, like "javascript:", is shown as text. */
	static SAFE_SCHEMES = ["http:", "https:", "mailto:", "tel:", "ftp:"];

	/******************************************************************************************************
	 * Adds the file cfwquery.css to another window, the same way as it is loaded in this page. It is found by
	 * its name. The content is not copied: browsers do not permit to read it if the page was opened as a file.
	 * If cfwquery-bundle.js is used, the styles are in an element that can be copied.
	 ******************************************************************************************************/
	static copyStyles(targetDocument) {
		const style = document.getElementById("cfwquery-style");
		if(style !== null) { targetDocument.head.append(targetDocument.importNode(style, true)); }
		for(const link of document.querySelectorAll('link[rel~="stylesheet"][href*="cfwquery"]')) {
			const copy = targetDocument.importNode(link);
			copy.href = link.href;	// the complete address
			targetDocument.head.append(copy);
		}
	}

	/******************************************************************************************************
	 * Returns true if the page is dark, detected by the color of the text.
	 ******************************************************************************************************/
	static isDark() {
		const values = (getComputedStyle(document.body).color.match(/[\d.]+/g) ?? [0, 0, 0]).map(Number);
		return (0.299 * values[0] + 0.587 * values[1] + 0.114 * values[2]) > 140;
	}

	/******************************************************************************************************
	 * Creates the outermost element of everything that is added to the page. The css only affects elements
	 * inside of it.
	 ******************************************************************************************************/
	static createRoot() {
		return $("<div>").addClass("cfwq").toggleClass("cfwq-dark", RenderUtils.isDark());
	}

	/******************************************************************************************************
	 * Removes the content of an element. Always use this one to replace content that can contain charts: they
	 * have to be destroyed, otherwise they would stay in memory and still react to changes of the size.
	 ******************************************************************************************************/
	static clear(element) {
		// belongs to a chart that might be removed
		document.getElementById("cfwq-chart-tooltip")?.remove();

		const Chart = Libraries.get("Chart");
		if(Chart !== null) {
			element.find("canvas").each((index, canvas) => Chart.getChart?.(canvas)?.destroy());
		}
		return element.empty();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static isNullOrEmpty(value) {
		return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
	}

	/******************************************************************************************************
	 * Parameters can be booleans or strings: menu=false, menu='none'
	 ******************************************************************************************************/
	static isTrue(value) { return value === true || String(value).trim().toLowerCase() === "true"; }

	/******************************************************************************************************
	 * Adds a value to the element: elements are appended, everything else is added as text.
	 ******************************************************************************************************/
	static appendValue(target, value) {
		if(value === null || value === undefined) { return target; }
		if(value.jquery !== undefined && typeof value.get === "function") { target.append(value); }
		else if(value instanceof Node) { target.append(value); }
		else { target.append(document.createTextNode(RenderUtils.toText(value))); }
		return target;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static toText(value) {
		return (typeof value === "object" && value !== null) ? JSON.stringify(value) : String(value);
	}

	/******************************************************************************************************
	 * Returns the URL if it is safe to be used for a link, null otherwise.
	 ******************************************************************************************************/
	static safeURL(url) {
		if(url === null || url === undefined || String(url).trim() === "") { return null; }
		try {
			const parsed = new URL(String(url).trim(), document.baseURI);
			return RenderUtils.SAFE_SCHEMES.includes(parsed.protocol) || parsed.protocol === document.location?.protocol
					? String(url).trim() : null;
		}catch{
			return null;
		}
	}

	/******************************************************************************************************
	 * Creates a link. Returns an element without a link if the URL is not safe.
	 ******************************************************************************************************/
	static createLink(url, isNewTab = true) {
		const safeURL = RenderUtils.safeURL(url);
		if(safeURL === null) { return $("<span>").attr("title", "This link has been removed, because its address is not allowed."); }

		const link = $("<a>").attr("href", safeURL);
		if(isNewTab) { link.attr("target", "_blank").attr("rel", "noopener noreferrer"); }
		return link;
	}

	/******************************************************************************************************
	 * Shows a spinning cog in an element until something else is rendered in it. Covers what is already there,
	 * like CFW.ui.toggleLoader() in the Java project.
	 * @return the loader, to remove it if nothing gets rendered
	 ******************************************************************************************************/
	static showLoader(target) {
		const element = $(target);
		const loader = RenderUtils.createRoot().addClass("cfwq-loader").attr("role", "status").append(
				$("<div>").append($("<span>").addClass("cfwq-icon-cog cfwq-spin"), $("<span>").text("Loading ...")));

		if(element.contents().length > 0) {
			const padding = element.innerHeight() - element.height();
			loader.addClass("cfwq-loader-overlay").width(element.width()).height(element[0].scrollHeight - padding);
		}
		element.prepend(loader);
		return loader;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createButton(label, onClick) {
		return $("<button>").attr("type", "button").addClass("cfwq-btn").text(label).on("click", onClick);
	}

	/******************************************************************************************************
	 * Button with an icon instead of a text, see setIcon().
	 ******************************************************************************************************/
	static createIconButton(icon, label, onClick) {
		return RenderUtils.setIcon(RenderUtils.createButton("", onClick).addClass("cfwq-btn-icon"), icon, label);
	}

	/******************************************************************************************************
	 * @param icon the name of an icon that is defined in cfwquery.css as "cfwq-icon-{name}"
	 * @param label is shown when the mouse is over the button, and is read by screen readers
	 ******************************************************************************************************/
	static setIcon(button, icon, label) {
		return button.attr({ "data-icon": icon, title: label, "aria-label": label });
	}

	/******************************************************************************************************
	 * Message with the type INFO, SUCCESS, WARNING or ERROR, and with a button "x" to remove it.
	 ******************************************************************************************************/
	static createMessage(type, message) {
		const lower = String(type).toLowerCase().replace(/[^a-z]/g, "");
		const element = $("<div>").addClass("cfwq-message cfwq-message-"+lower)
						.attr("role", (lower === "error") ? "alert" : "status")
						.text(String(message));

		// the "x" is defined in the styles, it must not become a part of the text of the message
		const button = RenderUtils.createButton("", () => RenderUtils.removeMessage(element))
						.addClass("cfwq-message-remove").attr({ "aria-label": "Remove message", title: "Remove" });
		return element.append(button);
	}

	/******************************************************************************************************
	 * Removes a message, and with the last one of the results also the link "Remove All".
	 ******************************************************************************************************/
	static removeMessage(element) {
		const results = element.closest(".cfwq-results");
		const messages = results.find(".cfwq-message");
		const index = messages.index(element);
		const hasFocus = element[0].contains(document.activeElement);

		element.remove();
		if(messages.length <= 1) { results.children(".cfwq-remove-all").remove(); }
		// multiple messages can be removed with the keyboard
		if(hasFocus) { messages.eq((index < messages.length - 1) ? index + 1 : index - 1).find(".cfwq-message-remove").trigger("focus"); }
	}

	/******************************************************************************************************
	 * Adds the link "Remove All" above the results if they contain messages. It also removes itself.
	 ******************************************************************************************************/
	static addRemoveAll(results) {
		if(results.find(".cfwq-message").length === 0) { return; }
		const link = RenderUtils.createButton("Remove All", () => {
			results.find(".cfwq-message").remove();
			link.remove();
		});
		results.prepend(link.addClass("cfwq-remove-all").attr("title", "Remove all messages"));
	}

	/******************************************************************************************************
	 * Selects the content of an element, used on double click for csv, json, xml and texttable.
	 ******************************************************************************************************/
	static selectContent(element) {
		const range = document.createRange();
		range.selectNodeContents(element);
		const selection = window.getSelection();
		selection.removeAllRanges();
		selection.addRange(range);
	}

	/******************************************************************************************************
	 * Lets the browser download a text as a file.
	 ******************************************************************************************************/
	static downloadText(filename, text) {
		const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = filename;
		document.body.append(link);
		link.click();
		link.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	}

	/******************************************************************************************************
	 * Adds a parameter to the end of an address like "https://example.com/page?a=1#part", and removes the
	 * previous one with the same name. Everything else stays exactly as it is.
	 *
	 * @param value the encoded value, or null to only remove the parameter
	 ******************************************************************************************************/
	static setParameter(address, name, value) {
		const [, start, query, hash] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s.exec(address);

		const parameters = (query ?? "") === "" ? [] : query.split("&").filter(other => other.split("=")[0] !== name);
		if(value !== null) { parameters.push(name+"="+value); }
		return start + ((parameters.length > 0) ? "?"+parameters.join("&") : "") + (hash ?? "");
	}

	/******************************************************************************************************
	 * Returns the decoded value of a parameter, or an empty string if the address does not contain it.
	 ******************************************************************************************************/
	static getParameter(address, name) {
		const query = /^[^?#]*\?([^#]*)/.exec(address)?.[1] ?? "";
		return new URLSearchParams(query).get(name) ?? "";
	}
}
