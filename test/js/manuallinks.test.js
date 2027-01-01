/**************************************************************************************************************
 * Tests for the links to single pages of the manual: ?cfwqueryPage=command|sort
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_LIBRARIES, createPage, EVIL, openExamplePage, simulateVisibility } from "../support/page.js";

const ADDRESS = "https://example.test/page";
const WEBSITE = "https://xresch.github.io/CFWQL-JS/";

const wait = (millis = 30) => new Promise(resolve => setTimeout(resolve, millis));
const findButton = (parent, text) => [...parent.querySelectorAll("button")].find(button => button.textContent === text);
const getTitle = element => element.querySelector(".cfwq-manual-content h1").textContent;
const getModals = page => page.document.querySelectorAll(".cfwq-modal");

/** Opens a page of a website, "search" is the part of its address with the parameters. */
const open = (search = "", options = {}) => createPage(ALL_LIBRARIES, { url: ADDRESS+search, beforeLoad: simulateVisibility, ...options });

/** Clicks on a page in the list of the manual and returns the address of the browser. */
async function choosePage(page, manual, title) {
	findButton(manual.querySelector("nav"), title).click();
	await wait();
	return page.window.location.href;
}

/*****************************************************************************************************
 * Expected A: the address of the browser is a link to the page that is shown.
 *****************************************************************************************************/
describe("manual links: address of the browser", () => {

	//================================================================
	// The first page is shown without a click, its link is in the address too.
	//================================================================
	it("contains the category and the name of the page that is shown", async () => {
		//-------------------------------------------
		// First page
		const page = open();
		page.CFWQuery.renderManual(page.target);
		await wait();
		assert.equal(page.window.location.href, ADDRESS+"?cfwqueryPage=general|000_query");

		//-------------------------------------------
		// One page of every category
		assert.equal(await choosePage(page, page.target, "JavaScript API"), ADDRESS+"?cfwqueryPage=general|900_query_api");
		assert.equal(await choosePage(page, page.target, "random"), ADDRESS+"?cfwqueryPage=source|random");
		assert.equal(await choosePage(page, page.target, "sort"), ADDRESS+"?cfwqueryPage=command|sort");
		assert.equal(await choosePage(page, page.target, "round()"), ADDRESS+"?cfwqueryPage=function|round");
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Opens the manual with the button of the editor.
	//================================================================
	it("is also changed by the manual in a window", async () => {
		const page = open();
		page.CFWQuery.createEditor(page.target);
		findButton(page.target, "Manual").click();
		await wait();
		assert.equal(page.window.location.href, ADDRESS+"?cfwqueryPage=general|000_query");
		assert.equal(await choosePage(page, getModals(page)[0], "sort"), ADDRESS+"?cfwqueryPage=command|sort");
	});

	//================================================================
	// The address belongs to the website: its own parameters have to stay exactly as
	// they are, and the button "Back" has to leave the page like before.
	//================================================================
	it("keeps everything else of the website", async () => {
		//-------------------------------------------
		// Open a page
		const page = open("?a=1+2%20&cfwqueryPageSize=5&b#part|x");
		page.window.history.replaceState({ id: 7 }, "");
		const countEntries = page.window.history.length;
		page.CFWQuery.renderManual(page.target);
		assert.equal(await choosePage(page, page.target, "sort"), ADDRESS+"?a=1+2%20&cfwqueryPageSize=5&b&cfwqueryPage=command|sort#part|x");

		//-------------------------------------------
		// Remove the manual
		page.target.remove();
		await wait();
		assert.equal(page.window.location.href, ADDRESS+"?a=1+2%20&cfwqueryPageSize=5&b#part|x");
		assert.deepEqual({ ...page.window.history.state }, { id: 7 });
		assert.equal(page.window.history.length, countEntries);
	});

	//================================================================
	// The results of a search have no link. A wrong link would be worse than none.
	//================================================================
	it("has no link while the results of a search are shown", async () => {
		const page = open();
		page.CFWQuery.renderManual(page.target);
		await choosePage(page, page.target, "sort");
		const search = page.$(page.target).find("input[aria-label='Search Manual']").val("timezone");
		search[0].dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		assert.equal(page.window.location.href, ADDRESS);
	});
});

/*****************************************************************************************************
 * Expected A: a link opens its page.
 *****************************************************************************************************/
describe("manual links: opening a link", () => {

	//================================================================
	// The manual of the website shows the page, although the website has defined
	// another one. Programs for messages often write %7C instead of |.
	//================================================================
	it("renderManual() shows the page of the link", async () => {
		for(const search of ["?cfwqueryPage=function|round", "?cfwqueryPage=FUNCTION%7CRound", "?a=1&cfwqueryPage=function|round&b=2#part"]) {
			//-------------------------------------------
			// Page of the link
			const page = open(search);
			page.CFWQuery.renderManual(page.target, { type: "COMMAND", name: "sort" });
			assert.equal(getTitle(page.target), "Function: round()");
			await wait();
			assert.equal(getModals(page).length, 0);
			assert.ok(page.window.location.href.includes("cfwqueryPage=function|round"), page.window.location.href);

			//-------------------------------------------
			// The link is only used once
			page.CFWQuery.renderManual(page.target, { type: "COMMAND", name: "sort" });
			assert.equal(getTitle(page.target), "Command: sort");
		}
	});

	//================================================================
	// Without a visible manual in the page, the link opens a window. The examples can
	// be tried if there is an editor.
	//================================================================
	it("a website without a visible manual shows the page in a window", async () => {
		const SEARCH = "?cfwqueryPage=command|sort";

		//-------------------------------------------
		// Website with an editor
		const withEditor = open(SEARCH);
		const editor = withEditor.CFWQuery.createEditor(withEditor.target);
		await wait();
		assert.equal(getModals(withEditor).length, 1);
		assert.equal(getTitle(getModals(withEditor)[0]), "Command: sort");
		assert.equal(withEditor.window.location.href, ADDRESS+SEARCH);
		findButton(getModals(withEditor)[0], "Try it").click();
		assert.match(editor.getQuery(), /\| sort/);

		//-------------------------------------------
		// Website with a hidden manual
		const withHidden = open(SEARCH);
		withHidden.target.hidden = true;
		withHidden.CFWQuery.renderManual(withHidden.target);
		await wait();
		assert.equal(getTitle(getModals(withHidden)[0]), "Command: sort");

		//-------------------------------------------
		// Website with nothing
		const empty = open(SEARCH);
		await wait();
		assert.equal(getTitle(getModals(empty)[0]), "Command: sort");
		assert.equal(findButton(getModals(empty)[0], "Try it"), undefined);
		for(const { errors } of [withEditor, withHidden, empty]) { assert.deepEqual(errors, []); }
	});

	//================================================================
	// Without a link, nothing may open by itself.
	//================================================================
	it("nothing is opened if the address has no valid link", async () => {
		for(const search of ["", "?a=1", "?cfwqueryPage", "?cfwqueryPage=", "?cfwqueryPage=sort", "?cfwqueryPage=|sort", "?cfwqueryPage=command|", "#?cfwqueryPage=command|sort"]) {
			const page = open(search);
			page.CFWQuery.createEditor(page.target);
			await wait();
			assert.equal(getModals(page).length, 0, search);
			assert.equal(page.window.location.href, ADDRESS+search);
			assert.deepEqual(page.errors, []);
		}
	});

	//================================================================
	// Everybody can write a link. Its text must never be used as HTML.
	//================================================================
	it("a link to an unknown page shows a message", async () => {
		const page = open("?cfwqueryPage=command|"+encodeURIComponent(EVIL));
		page.CFWQuery.renderManual(page.target);
		await wait();
		assert.match(page.target.querySelector(".cfwq-manual-content").textContent, /no manual page for '<img/);
		assert.equal(page.document.querySelectorAll("img").length, 0);
		assert.equal(page.window.isHacked, undefined);
		assert.equal(page.window.location.href, ADDRESS);
	});

	//================================================================
	// Creates the link of every page and reads it again.
	//================================================================
	it("every page of the manual has its own link", () => {
		const page = open();
		const { CFWQueryManual, internals: { ManualAccess } } = page.CFWQuery;
		const pages = [...CFWQueryManual.getPages()];
		const links = new Set();

		for(const { type, name, title } of pages) {
			const link = ManualAccess.createLink(WEBSITE, { type, name });
			links.add(link);
			const target = ManualAccess.readLink(link);
			assert.equal(target.type, type);
			assert.equal(target.name, name.replace(".html", "").toLowerCase());

			// for an alias, the page of the command is opened
			page.CFWQuery.renderManual(page.target, { ...target });
			const current = page.target.querySelector("nav button[aria-current]").textContent;
			assert.ok(current === title || CFWQueryManual.resolveAlias(type, name) === current, link);
		}
		assert.equal(links.size, pages.length);
	});

	//================================================================
	// Opens index.html with a link, and without one.
	//================================================================
	it("index.html opens the tab 'Manual' with the page", async () => {
		//-------------------------------------------
		// With a link
		const linked = openExamplePage({ search: "?cfwqueryPage=command|sort", beforeLoad: simulateVisibility });
		await wait();
		assert.equal(linked.document.getElementById("tab-manual").getAttribute("aria-selected"), "true");
		assert.equal(getTitle(linked.document.getElementById("manual")), "Command: sort");
		assert.equal(getModals(linked).length, 0);
		assert.deepEqual(linked.errors, []);

		//-------------------------------------------
		// Without a link
		const normal = openExamplePage({ beforeLoad: simulateVisibility });
		await wait();
		assert.equal(normal.document.getElementById("tab-editor").getAttribute("aria-selected"), "true");
		assert.equal(normal.window.location.search, "");
	});
});

/*****************************************************************************************************
 * Expected B: the address has no link if the manual is not visible.
 *****************************************************************************************************/
describe("manual links: manual is not visible anymore", () => {

	//================================================================
	// Closes the window in every possible way.
	//================================================================
	it("closing the window removes the link", async () => {
		const closings = {
			  button: page => page.document.querySelector(".cfwq-modal-close").click()
			, escape: page => page.document.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
			, outside: page => page.document.querySelector(".cfwq-modal-overlay").dispatchEvent(new page.window.MouseEvent("mousedown", { bubbles: true }))
			, tryIt: page => findButton(getModals(page)[0], "Try it").click()
			, method: (page, close) => close()
		};
		for(const [name, closeWith] of Object.entries(closings)) {
			const page = open("?a=1");
			const close = page.CFWQuery.openManual({ type: "COMMAND", name: "sort", onTry: () => {} });
			await wait();
			assert.equal(page.window.location.search, "?a=1&cfwqueryPage=command|sort", name);
			closeWith(page, close);
			await wait();
			assert.equal(getModals(page).length, 0, name);
			assert.equal(page.window.location.search, "?a=1", name);
		}
	});

	//================================================================
	// The website hides the manual or something around it. When it is shown again,
	// the link has to be there again.
	//================================================================
	it("hiding the manual removes the link, showing it again adds it", async () => {
		const page = open();
		const container = page.target.appendChild(page.document.createElement("div"));
		page.CFWQuery.renderManual(container);
		await choosePage(page, container, "sort");

		const changes = [
			  isHidden => { page.target.hidden = isHidden; }
			, isHidden => { container.style.display = isHidden ? "none" : ""; }
		];
		for(const hide of changes) {
			hide(true);
			await wait();
			assert.equal(page.window.location.href, ADDRESS);
			hide(false);
			await wait();
			assert.equal(page.window.location.href, ADDRESS+"?cfwqueryPage=command|sort");
		}
	});

	//================================================================
	// The website removes the manual, or replaces it with something else.
	//================================================================
	it("removing the manual from the page removes the link", async () => {
		for(const remove of [target => target.remove(), target => { target.innerHTML = ""; }, target => { target.textContent = "something else"; }]) {
			const page = open();
			page.CFWQuery.renderManual(page.target);
			assert.equal(await choosePage(page, page.target, "sort"), ADDRESS+"?cfwqueryPage=command|sort");
			remove(page.target);
			await wait();
			assert.equal(page.window.location.href, ADDRESS);
		}
	});

	//================================================================
	// A window above the manual of the page: the address belongs to the window until
	// it is closed.
	//================================================================
	it("after closing a window, the link is the one of the manual below", async () => {
		const page = open();
		page.CFWQuery.renderManual(page.target, { type: "COMMAND", name: "sort" });
		await wait();
		const close = page.CFWQuery.openManual({ type: "FUNCTION", name: "round" });
		await wait();
		assert.equal(page.window.location.search, "?cfwqueryPage=function|round");
		close();
		await wait();
		assert.equal(page.window.location.search, "?cfwqueryPage=command|sort");
	});

	//================================================================
	// Switches between the tabs of index.html.
	//================================================================
	it("another tab of index.html removes the link", async () => {
		const { window, document } = openExamplePage({ search: "?cfwqueryPage=command|sort", beforeLoad: simulateVisibility });
		await wait();
		assert.equal(window.location.search, "?cfwqueryPage=command|sort");
		document.getElementById("tab-api").click();
		await wait();
		assert.equal(window.location.search, "");
		document.getElementById("tab-manual").click();
		await wait();
		assert.equal(window.location.search, "?cfwqueryPage=command|sort");
	});
});

/*****************************************************************************************************
 * Expected C: without the file cfwquery-manual.js, the page is opened on the website of the project.
 *****************************************************************************************************/
describe("manual links: without cfwquery-manual.js", () => {

	/** Remembers the addresses that are opened, instead of opening them. */
	const rememberOpened = window => {
		const opened = [];
		window.open = (...parameters) => { opened.push(parameters); return null; };
		return opened;
	};

	//================================================================
	// The method openManual(), with every type of page and without one.
	//================================================================
	it("openManual() opens the same page on the website", () => {
		const page = open("", { files: ["cfwquery-core.js"] });
		const opened = rememberOpened(page.window);
		page.CFWQuery.openManual();
		page.CFWQuery.openManual({ type: "GENERAL", name: "300_query_time.html" });
		page.CFWQuery.openManual({ type: "source", name: "random" });
		page.CFWQuery.openManual({ type: "COMMAND", name: "Sort" });
		page.CFWQuery.openManual({ type: "FUNCTION", name: "round" });
		assert.deepEqual(opened, ["", "?cfwqueryPage=general|300_query_time", "?cfwqueryPage=source|random", "?cfwqueryPage=command|sort", "?cfwqueryPage=function|round"]
				.map(search => [WEBSITE+search, "_blank", "noopener"]));
		assert.equal(page.window.location.href, ADDRESS);
	});

	//================================================================
	// Clicks on every button of index-noManual.html. Each address has to open the
	// page with the same name in index.html, which is the page of the website.
	//================================================================
	it("the buttons of index-noManual.html open pages that exist on the website", async () => {
		//-------------------------------------------
		// Click on the buttons
		const { window, document, errors } = openExamplePage({ file: "index-noManual.html", beforeLoad: simulateVisibility });
		const opened = rememberOpened(window);
		const buttons = [...document.querySelectorAll("#manual-buttons button"), findButton(document.getElementById("editor"), "Manual")];
		for(const button of buttons) { button.click(); }
		assert.equal(opened.length, buttons.length);
		assert.equal(document.querySelector(".cfwq-modal"), null);
		assert.deepEqual(errors, []);

		//-------------------------------------------
		// Open the addresses
		const titles = [];
		for(const [address] of opened) {
			assert.ok(address.startsWith(WEBSITE), address);
			const search = address.substring(WEBSITE.length);
			if(search === "") { continue; }
			const website = openExamplePage({ search, beforeLoad: simulateVisibility });
			titles.push(getTitle(website.document.getElementById("manual")));
		}
		assert.equal(titles.length, buttons.length - 2, "all except the two buttons for the first page");
		assert.deepEqual(titles.slice(1), ["Source: random", "Command: sort", "Function: round()"]);
		assert.match(titles[0], /Time/);
	});

	//================================================================
	// The website itself has no manual, so a link to it changes nothing.
	//================================================================
	it("a link to a website without the manual opens nothing", async () => {
		const page = open("?cfwqueryPage=command|sort", { files: ["cfwquery-core.js"] });
		const opened = rememberOpened(page.window);
		page.CFWQuery.createEditor(page.target);
		await wait();
		assert.deepEqual(opened, []);
		assert.equal(getModals(page).length, 0);
		findButton(page.target, "Manual").click();
		assert.deepEqual(opened, [[WEBSITE, "_blank", "noopener"]]);
		assert.deepEqual(page.errors, []);
	});
});
