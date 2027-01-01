import { Libraries } from "./Libraries.js";

/**************************************************************************************************************
 * Connects the core with the manual. The manual has its own file, cfwquery-manual.js, and the website decides
 * if it loads it or not. The file sets the variable "manual" as soon as it is loaded.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class ManualAccess {

	/** is opened if the manual is not loaded */
	static WEBSITE = "https://xresch.github.io/CFWQL-JS/";

	/** the class CFWQueryManual, or null if the file cfwquery-manual.js is not loaded */
	static manual = null;

	/** parameter of an address that links to a page of the manual: ?cfwqueryPage={type}|{name} */
	static PARAMETER = "cfwqueryPage";

	/** the page of the link that was used to open this website, or null if there is none or it was already shown */
	static requestedPage = ManualAccess.readLink(globalThis.location?.href ?? "");

	/** the first editor of a website that was opened with such a link, its manual is used to show the page */
	static editor = null;

	/******************************************************************************************************
	 * Creates a link to a page of the manual. Everything else in the address stays as it is.
	 *
	 * @param address of a website that contains the manual
	 * @param page { type, name }, or null to remove the page from the address
	 ******************************************************************************************************/
	static createLink(address, page) {
		const [, start, query, hash] = /^([^?#]*)(?:\?([^#]*))?(#.*)?$/s.exec(address);

		const parameters = (query ?? "") === "" ? [] : query.split("&").filter(other => other.split("=")[0] !== ManualAccess.PARAMETER);
		if(page !== null) {
			const type = String(page.type).toLowerCase();
			// general pages have the name of their file
			const name = String(page.name).toLowerCase().replace(/\.html$/, "");
			parameters.push(ManualAccess.PARAMETER+"="+encodeURIComponent(type)+"|"+encodeURIComponent(name));
		}
		return start + ((parameters.length > 0) ? "?"+parameters.join("&") : "") + (hash ?? "");
	}

	/******************************************************************************************************
	 * Returns the page of a link as { type, name }, or null if the address does not contain one.
	 ******************************************************************************************************/
	static readLink(address) {
		const query = /^[^?#]*\?([^#]*)/.exec(address)?.[1] ?? "";
		const [, type, name] = /^([^|]+)\|(.+)$/s.exec(new URLSearchParams(query).get(ManualAccess.PARAMETER) ?? "") ?? [];
		return (name === undefined) ? null : { type: type.toUpperCase(), name };
	}

	/******************************************************************************************************
	 * Returns the page of the link for a manual that is shown in an element of the website, or null. If the
	 * element is hidden, the page is also shown in a window, see ManualLink.openRequestedPage().
	 ******************************************************************************************************/
	static takeRequestedPage(element) {
		const page = ManualAccess.requestedPage;
		if(element.getClientRects().length > 0) { ManualAccess.requestedPage = null; }
		return page;
	}

	/******************************************************************************************************
	 * Returns the class CFWQueryManual, throws an error if something is missing.
	 ******************************************************************************************************/
	static require() {
		if(ManualAccess.manual === null) {
			throw new Error("The manual needs the file cfwquery-manual.js, but it is not loaded. Add it to the page after cfwquery-core.js.");
		}
		Libraries.require("jQuery", "The manual");
		return ManualAccess.manual;
	}

	/******************************************************************************************************
	 * Shows the manual in a window above the page. If the manual is not loaded, the same page is opened on the
	 * website of the project, in a new tab.
	 *
	 * @param type (optional) type of the page to start with, like "COMMAND"
	 * @param name (optional) name of the page to start with, like "sort"
	 * @param onTry (optional) function(query): shows a button "Try it" for every example
	 * @return function that closes the window. Does nothing for the website, a page can't close it
	 ******************************************************************************************************/
	static open(type = null, name = null, onTry = null) {
		if(ManualAccess.manual === null) {
			window.open(ManualAccess.createLink(ManualAccess.WEBSITE, (name === null) ? null : { type, name }), "_blank", "noopener");
			return () => {};
		}

		const manual = ManualAccess.require();
		if(name === null && ManualAccess.requestedPage !== null) { ({ type, name } = ManualAccess.requestedPage); }
		ManualAccess.requestedPage = null;
		return manual.openPage(type, name, onTry);
	}
}
