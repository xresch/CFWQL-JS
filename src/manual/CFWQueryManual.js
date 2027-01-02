/**************************************************************************************************************
 * The manual: the general pages of the folder docs, and one page for every source, command and function.
 * See the classes CFWQueryManualPage... in the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWInternalQuery } from "../core/CFWInternalQuery.js";
import { CFWQueryContext } from "../core/CFWQueryContext.js";
import { CFWQueryRegistry } from "../core/CFWQueryRegistry.js";
import { CFWQueryMode } from "../editor/CFWQueryMode.js";
import { HTMLSanitizer } from "../render/HTMLSanitizer.js";
import { $, Libraries } from "../render/Libraries.js";
import { Overlays } from "../render/Overlays.js";
import { RenderUtils } from "../render/RenderUtils.js";
import { CFWSecurity } from "../runtime/cfw/CFWSecurity.js";
import { ManualLink } from "./ManualLink.js";
import { ManualSearch } from "./ManualSearch.js";
import pages from "virtual:manual-pages";

export class CFWQueryManual {

	/******************************************************************************************************
	 * Returns all pages in the order of the manual: [ { type, name, title } ]. Aliases of commands have their
	 * own page, which only contains a link to the page of the command.
	 ******************************************************************************************************/
	static getPages() {

		const result = [];
		for(const [path, html] of Object.entries(pages)) {
			if(!path.startsWith("general/")) { continue; }
			const title = html.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1] ?? path;
			result.push({ type: "GENERAL", name: path.substring("general/".length), title });
		}

		for(const name of CFWQueryRegistry.getSourceList().keySet()) {
			result.push({ type: "SOURCE", name, title: name });
		}
		for(const name of CFWQueryRegistry.getCommandList().keySet()) {
			result.push({ type: "COMMAND", name, title: name });
		}
		for(const name of CFWQueryRegistry.getFunctionList().keySet()) {
			result.push({ type: "FUNCTION", name, title: name+"()" });
		}
		return result;
	}

	/******************************************************************************************************
	 * Returns the name of the page in lower case, for an alias the name of the command.
	 ******************************************************************************************************/
	static resolveAlias(type, name) {
		name = String(name).trim().toLowerCase();
		if(type !== "COMMAND" || !CFWQueryRegistry.commandExists(name)) { return name; }
		return CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), name).getUniqueName().toLowerCase();
	}

	/******************************************************************************************************
	 * Returns the page as HTML, or null if it does not exist.
	 ******************************************************************************************************/
	static getPageHTML(type, name) {

		const escape = CFWSecurity.escapeHTMLEntities;
		name = String(name).trim().toLowerCase();

		switch(String(type).toUpperCase()) {

			case "GENERAL": return pages["general/"+name] ?? null;

			case "SOURCE": {
				if(!CFWQueryRegistry.sourceExists(name)) { return null; }
				const source = CFWQueryRegistry.createSourceInstance(new CFWInternalQuery(), name);
				return "<h1>Source: "+escape(source.uniqueName())+"</h1>"
						+"<p>"+source.descriptionShort()+"</p>"
						+"<h2>Parameters</h2>"+source.getParameterListHTML()
						+"<h2>Time Handling</h2><p>"+source.descriptionTime()+"</p>"
						+"<h2>Usage</h2>"+source.descriptionHTML();
			}
			case "COMMAND": {
				if(!CFWQueryRegistry.commandExists(name)) { return null; }
				const command = CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), name);
				const mainName = command.getUniqueName().toLowerCase();
				if(name !== mainName) {
					return "<h1>Command: "+escape(name)+"</h1>"
							+"<p>This is an alias for the command <a href=\"#\" data-manual-type=\"COMMAND\" data-manual-name=\""+escape(mainName)+"\">"+escape(command.getUniqueName())+"</a>.</p>";
				}
				const names = [...command.uniqueNameAndAliases()];
				return "<h1>Command: "+escape(command.getUniqueName())+"</h1>"
						+"<p>"+command.descriptionShort()+"</p>"
						+((names.length > 1) ? "<p><b>Aliases:&nbsp;</b>"+names.slice(1).map(escape).join(", ")+"</p>" : "")
						+"<h2>Syntax</h2><pre><code class=\"language-cfwquery syntax\">"+escape(command.descriptionSyntax())+"</code></pre>"
						+(command.descriptionSyntaxDetailsHTML() ?? "")
						+"<h2>Usage</h2>"+command.descriptionHTML();
			}
			case "FUNCTION": {
				if(!CFWQueryRegistry.functionExists(name)) { return null; }
				const func = CFWQueryRegistry.createFunctionInstance(new CFWQueryContext(), name);
				return "<h1>Function: "+escape(func.uniqueName())+"()</h1>"
						+"<p>"+func.descriptionShort()+"</p>"
						+"<h2>Syntax</h2><pre><code class=\"language-cfwquery syntax\">"+escape(func.descriptionSyntax())+"</code></pre>"
						+(func.descriptionSyntaxDetailsHTML() ?? "")
						+"<h2>Usage</h2>"+func.descriptionHTML();
			}
			default: return null;
		}
	}

	/******************************************************************************************************
	 * Creates the element with a page.
	 *
	 * @param onTry (optional) function(query): shows a button "Try it" for every example
	 * @param onOpen (optional) function(type, name): opens another page, called for links between the pages. The
	 *        default is to show it in a window
	 ******************************************************************************************************/
	static createPage(type, name, onTry = null, onOpen = (otherType, otherName) => CFWQueryManual.openPage(otherType, otherName, onTry)) {

		const html = CFWQueryManual.getPageHTML(type, name);
		const page = $("<div>").addClass("cfwq-manual-page");
		if(html === null) { return page.append(RenderUtils.createMessage("WARNING", "There is no manual page for '"+name+"'.")); }

		page.append(HTMLSanitizer.toFragment(html));
		page.on("click", "a[data-manual-type]", event => {
			event.preventDefault();
			onOpen(event.currentTarget.dataset.manualType, event.currentTarget.dataset.manualName);
		});

		page.find("code.language-cfwquery").each((index, code) => {
			const query = code.textContent.trim();
			CFWQueryMode.highlight(code, query, Libraries.get("CodeMirror"));
			$(code).closest("pre").addClass("cm-s-"+CFWQueryMode.THEME);
			// the syntax starts with a command too, but is not an example
			if(onTry !== null && !code.classList.contains("syntax") && CFWQueryManual.isQuery(query)) {
				$(code).parent().after(RenderUtils.createButton("Try it", () => onTry(query)).addClass("cfwq-try"));
			}
		});
		return page;
	}

	/******************************************************************************************************
	 * Returns true if the text can be executed. Some examples only show data, results or a part of a query.
	 * A query starts with a pipe or with a command after its comments. It does not need the command source,
	 * records can also be created with others like "record" or "stored".
	 ******************************************************************************************************/
	static isQuery(text) {
		const query = text.replace(/^(?:\s|#[^\n]*|\/\*[\s\S]*?\*\/)+/, "");
		return query.startsWith("|") || CFWQueryRegistry.commandExists(/^\w*/.exec(query)[0].toLowerCase());
	}

	/******************************************************************************************************
	 * Shows the whole manual in a window, see render(). The window is closed when an example is tried.
	 *
	 * @param type (optional) type of the page to start with, the default is the first page
	 * @param name (optional) name of the page to start with
	 * @return function that closes the window
	 ******************************************************************************************************/
	static openPage(type = null, name = null, onTry = null) {
		const container = $("<div>").addClass("cfwq-manual-window");
		const close = Overlays.showModal("Manual", container);
		CFWQueryManual.render(container[0], (onTry === null) ? null : query => { close(); onTry(query); }, type, name);
		return close;
	}

	/******************************************************************************************************
	 * Creates the element with the results of a search.
	 *
	 * @param results as returned by ManualSearch.search()
	 * @param getPath function(page) that returns the text shown below the title
	 * @param onOpen function(page) that is called when a title is clicked
	 ******************************************************************************************************/
	static createSearchResults(results, getPath, onOpen) {

		const element = $("<div>").addClass("cfwq-manual-page")
						.append($("<h1>").text("Search: "+results.length+((results.length === 1) ? " Result" : " Results")));

		for(const { page, snippet } of results) {
			const link = $("<a>").attr("href", "#").text(page.title).on("click", event => {
				event.preventDefault();
				onOpen(page);
			});
			element.append($("<div>").addClass("cfwq-manual-result").append(
				  $("<h3>").append(link)
				, $("<div>").addClass("cfwq-muted").append($("<b>").text("Path: "), document.createTextNode(getPath(page)))
				, $("<p>").append(snippet.map(({ text, isHit }) => isHit ? $("<mark>").text(text) : document.createTextNode(text)))
			));
		}
		return element;
	}

	/******************************************************************************************************
	 * Shows the whole manual with a list of all pages and two fields:
	 *   - Search Manual: searches in the content of the pages and shows the results instead of a page
	 *   - Filter Menu: only shows the pages in the list which have the text in their title
	 *
	 * As long as the manual is visible, the address of the browser is a link to the page, see ManualLink.
	 *
	 * @param onTry (optional) function(query): shows a button "Try it" for every example
	 * @param startType (optional) "GENERAL", "SOURCE", "COMMAND" or "FUNCTION", the default is the first page
	 * @param startName (optional) name of the page to start with, like "sort"
	 ******************************************************************************************************/
	static render(element, onTry = null, startType = null, startName = null) {

		RenderUtils.clear($(element));

		const list = $("<nav>").attr("aria-label", "Pages of the manual");
		const content = $("<div>").addClass("cfwq-manual-content");
		const search = $("<input>").attr({ type: "search", placeholder: "Search Manual...", "aria-label": "Search Manual", title: "Searches in the content of all pages, press Enter to start" });
		const filter = $("<input>").attr({ type: "search", placeholder: "Filter Menu...", "aria-label": "Filter Menu", title: "Filters the titles in the list" });

		const manual = RenderUtils.createRoot().addClass("cfwq-manual").append($("<div>").addClass("cfwq-manual-list").append(search, filter, list), content);
		const link = new ManualLink(manual[0]);

		//---------------------------------
		// Create List
		const labels = { GENERAL: "General", SOURCE: "Sources", COMMAND: "Commands", FUNCTION: "Functions" };
		const allPages = CFWQueryManual.getPages();
		const groups = [];

		const findPage = (type, name) => {
			const mainType = String(type).toUpperCase();
			const mainName = CFWQueryManual.resolveAlias(mainType, name);
			// general pages have the name of their file
			return allPages.find(other => other.type === mainType && [mainName, mainName+".html"].includes(other.name.toLowerCase()));
		};
		const showByName = (type, name) => {
			const page = findPage(type, name);
			if(page !== undefined) { show(page); }
		};
		const show = page => {
			content.empty().append(CFWQueryManual.createPage(page.type, page.name, onTry, showByName)).scrollTop(0);
			for(const other of allPages) { other.button.attr("aria-current", (other === page) ? "page" : null); }
			link.setPage(page);

			// scroll the list to the page. Not with scrollIntoView(), this would also scroll the website
			const box = list[0].getBoundingClientRect();
			const { top, bottom } = page.button[0].getBoundingClientRect();
			if(top < box.top || bottom > box.bottom) { list.scrollTop(list.scrollTop() + top - box.top - box.height/2); }
		};

		for(const [type, label] of Object.entries(labels)) {
			const pagesOfType = allPages.filter(page => page.type === type);
			const group = $("<div>").append($("<h4>").text(label));
			for(const page of pagesOfType) {
				page.button = $("<button>").attr("type", "button").text(page.title).on("click", () => show(page));
				group.append(page.button);
			}
			groups.push({ group, pagesOfType });
			list.append(group);
		}

		//---------------------------------
		// Search Manual
		const manualSearch = new ManualSearch(allPages, page => CFWQueryManual.getPageHTML(page.type, page.name));
		search.on("keydown", event => {
			if(event.key !== "Enter") { return; }
			// the manual can be inside of a form of the website
			event.preventDefault();

			const query = String(search.val()).trim();
			if(query === "") { return; }

			const results = manualSearch.search(query);
			content.empty().append(CFWQueryManual.createSearchResults(results, page => labels[page.type]+" >> "+page.title, show)).scrollTop(0);
			for(const page of allPages) { page.button.attr("aria-current", null); }
			link.setPage(null);
		});

		//---------------------------------
		// Filter Menu, "*" stands for any text
		filter.on("input", () => {
			const parts = String(filter.val()).trim().split("*").map(part => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
			const regex = new RegExp(parts.join(".*"), "i");
			for(const { group, pagesOfType } of groups) {
				let count = 0;
				for(const page of pagesOfType) {
					const isVisible = regex.test(page.title);
					page.button.toggle(isVisible);
					if(isVisible) { count++; }
				}
				group.toggle(count > 0);
			}
		});

		$(element).append(manual);

		//---------------------------------
		// First Page
		const startPage = (startName === null) ? allPages[0] : findPage(startType, startName);
		if(startPage !== undefined) { show(startPage); }
		else { content.append(CFWQueryManual.createPage(startType, startName)); }
	}
}
