/**************************************************************************************************************
 * Tests for the history of the editor.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_LIBRARIES, createPage, EVIL, openExamplePage } from "../support/page.js";

const KEY = "cfwquery-history";
const wait = (millis = 80) => new Promise(resolve => setTimeout(resolve, millis));
const findButton = (parent, text) => [...parent.querySelectorAll("button")].find(button => button.textContent === text);

/** Opens a page with an editor. "saved" is the text that is already in the storage of the browser. */
function open(options = {}, saved = null) {
	const page = createPage(ALL_LIBRARIES, { beforeLoad: window => {
		if(saved !== null) { window.localStorage.setItem(KEY, saved); }
		// do not exist in jsdom, are used by Chart.js and CodeMirror
		window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
		window.focus = () => {};
	} });
	const editor = page.CFWQuery.createEditor(page.target, options);
	const getSaved = () => JSON.parse(page.window.localStorage.getItem(KEY) ?? "[]").map(({ query }) => query);
	const execute = query => { editor.setQuery(query); return editor.execute(); };
	const getModal = () => page.document.querySelector(".cfwq-modal");
	/** Clicks on the button "History" and returns the rows of the table. */
	const openHistory = () => {
		findButton(page.target, "History").click();
		return [...getModal().querySelectorAll("tbody tr")];
	};
	const getResult = () => page.target.querySelector(".cfwq-editor-results").textContent;
	return { page, editor, getSaved, execute, getModal, openHistory, getResult };
}

const createSaved = count => JSON.stringify(Array.from({ length: count }, (value, index) => ({ time: 1700000000000 - index * 1000, query: "| source empty records="+(index + 1) })));
const getQueries = rows => rows.map(row => row.cells[1].textContent);

/*****************************************************************************************************
 * Which queries are saved in the storage of the browser, in which order, and what happens if the
 * storage has a problem.
 *****************************************************************************************************/
describe("history: saved queries", () => {

	//================================================================
	// Executes two queries and opens the page again with the same storage. The
	// history still has to contain both of them.
	//================================================================
	it("contains the executed queries, the latest one first, also after the page is loaded again", async () => {
		//-------------------------------------------
		// Execute Queries
		const { page, execute, getSaved } = open();
		await execute("| source empty | set A=1");
		await execute("| source empty\n| set B='ü \"x\"'");
		const expected = ["| source empty\n| set B='ü \"x\"'", "| source empty | set A=1"];
		assert.deepEqual(getSaved(), expected);

		//-------------------------------------------
		// Load the page again
		const reloaded = open({}, page.window.localStorage.getItem(KEY));
		assert.deepEqual(getQueries(reloaded.openHistory()), expected);
		assert.deepEqual(reloaded.page.errors, []);
	});

	//================================================================
	// It does not matter how a query was executed. Queries with mistakes are saved
	// too, so that the user can correct them.
	//================================================================
	it("contains queries executed with the keyboard and the button, and queries with mistakes", async () => {
		//-------------------------------------------
		// Execute with the keyboard
		const { page, editor, getSaved } = open();
		editor.setQuery("| source empty");
		editor.codeMirror.getOption("extraKeys")["Ctrl-Enter"]();
		await wait();

		//-------------------------------------------
		// Execute a query with a mistake with the button
		editor.setQuery("| unknowncommand");
		page.target.querySelector(".cfwq-execute").click();
		await wait();

		//-------------------------------------------
		// Check the history
		assert.deepEqual(getSaved(), ["| unknowncommand", "| source empty"]);
	});

	//================================================================
	// The history is only for queries of the user, and only for those that were
	// really executed.
	//================================================================
	it("does not contain the first query of the website, empty queries and queries that were not executed", async () => {
		const { editor, execute, getSaved } = open({ query: "| source empty", execute: true });
		await wait();
		await execute("  \n ");
		editor.setQuery("| source empty records=3");
		assert.deepEqual(getSaved(), []);
	});

	//================================================================
	// A query that is executed again must not be in the history twice.
	//================================================================
	it("moves a query to the top if it is executed again", async () => {
		const { execute, getSaved } = open();
		for(const name of ["A", "B", "A"]) { await execute("| source empty | set "+name+"=1"); }
		assert.deepEqual(getSaved(), ["| source empty | set A=1", "| source empty | set B=1"]);
	});

	//================================================================
	// Starts with a full history. Another query has to replace the oldest one.
	//================================================================
	it("keeps the last 500 queries", async () => {
		const { execute, getSaved } = open({}, createSaved(500));
		await execute("| source empty | set NEW=1");
		const saved = getSaved();
		assert.equal(saved.length, 500);
		assert.equal(saved[0], "| source empty | set NEW=1");
		assert.equal(saved.at(-1), "| source empty records=499");
	});

	//================================================================
	// Two tabs of the browser share the same storage. A tab must not overwrite the
	// queries that were saved by the other one.
	//================================================================
	it("keeps queries that were added in another tab of the browser", async () => {
		const { page, execute, getSaved } = open();
		await execute("| source empty");
		page.window.localStorage.setItem(KEY, createSaved(1));
		await execute("| source empty | set A=1");
		assert.deepEqual(getSaved(), ["| source empty | set A=1", "| source empty records=1"]);
	});

	//================================================================
	// The space for the history is limited. If the queries are too long, old ones
	// are removed until the new one can be saved.
	//================================================================
	it("removes the oldest queries if there is not enough space", async () => {
		//-------------------------------------------
		// Start with more text than the history can save
		const long = Array.from({ length: 30 }, (value, index) => ({ time: 1700000000000 - index, query: index+" "+"x".repeat(100_000) }));
		const { page, execute, getSaved } = open({}, JSON.stringify(long));
		await execute("| source empty");

		//-------------------------------------------
		// Check which queries are left
		const saved = getSaved();
		assert.equal(saved[0], "| source empty");
		assert.ok(saved.length > 10 && saved.length < 21, saved.length+" queries");
		assert.equal(saved[1], long[0].query);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Another script could have changed the storage. Content that is not valid is
	// ignored, and is replaced by the next query.
	//================================================================
	it("ignores content that is not a history", async () => {
		for(const saved of ["{", "null", "5", "{\"a\": 1}", "[null, 1, {\"query\": 5, \"time\": 1}, {\"query\": \"x\"}]"]) {
			const { page, execute, openHistory, getModal, getSaved } = open({}, saved);
			assert.equal(openHistory().length, 0);
			assert.match(getModal().textContent, /No query has been executed yet/);
			await execute("| source empty");
			assert.deepEqual(getSaved(), ["| source empty"]);
			assert.deepEqual(page.errors, []);
		}
	});

	//================================================================
	// Some browsers do not permit a page to save something. The editor has to work
	// anyway, and the history shows a message.
	//================================================================
	it("queries are executed if the browser does not permit to save something", async () => {
		const { page, execute, openHistory, getModal } = open();
		Object.defineProperty(page.window, "localStorage", { get: () => { throw new Error("not permitted"); } });
		assert.equal((await execute("| source empty")).success, true);
		openHistory();
		assert.match(getModal().textContent, /does not permit this page to save the history/);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// With the option history=false nothing is saved, and there is no button.
	//================================================================
	it("can be turned off by the website", async () => {
		const { page, execute, getSaved } = open({ history: false });
		await execute("| source empty");
		assert.deepEqual(getSaved(), []);
		assert.equal(findButton(page.target, "History"), undefined);
	});
});

/*****************************************************************************************************
 * The window which is opened by the button 'History', with a table of the queries and the buttons
 * 'Execute' and 'Edit'.
 *****************************************************************************************************/
describe("history: window", () => {

	const QUERY = "| source empty | set RESULT='from the history'";
	const SAVED = JSON.stringify([{ time: new Date(2026, 2, 5, 8, 30, 15).getTime(), query: QUERY }]);

	/** The overlay with the results of a query of the history, or null. */
	const getOverlay = page => page.document.querySelector(".cfwq-lower-half");
	const mouseDown = (page, element) => element.dispatchEvent(new page.window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
	const pressEscape = page => page.document.activeElement.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

	/** Opens the history and executes its first query. */
	const executeFirst = async (options, saved = SAVED) => {
		const opened = open(options, saved);
		const rows = opened.openHistory();
		findButton(rows[0], "Execute").click();
		await wait();
		return { ...opened, rows };
	};

	//================================================================
	// Checks the title, the columns, the format of the time and the colors of the
	// query.
	//================================================================
	it("shows a table with the dataviewer, the buttons are in the last two columns", () => {
		//-------------------------------------------
		// Open the history
		const { openHistory, getModal } = open({}, SAVED);
		const [row] = openHistory();

		//-------------------------------------------
		// Check the window and the columns
		assert.equal(getModal().querySelector("h3").textContent, "Query History");
		assert.ok(getModal().querySelector(".cfwq-dataviewer .cfwq-dataviewer-menu") !== null);
		assert.deepEqual([...getModal().querySelectorAll("thead th")].map(cell => cell.textContent), ["Time", "Query", "Execute", "Edit"]);

		//-------------------------------------------
		// Check the row
		assert.deepEqual([...row.cells].map(cell => cell.textContent), ["2026-03-05 08:30:15", QUERY, "Execute", "Edit"]);
		assert.ok(row.cells[2].querySelector("button") !== null && row.cells[3].querySelector("button") !== null);
		assert.ok(row.cells[1].querySelector(".cm-keyword") !== null, "with colors");
	});

	//================================================================
	// The user has to know that the history is lost when the browser cache is
	// cleared. The warning cannot be removed, and is above the table.
	//================================================================
	it("shows a warning above the table that the queries are only stored in the browser", () => {
		//-------------------------------------------
		// Check the text
		const { openHistory, getModal } = open({}, SAVED);
		openHistory();
		const warning = getModal().querySelector(".cfwq-message-warning");
		assert.match(warning.textContent, /only stored in the cache of this browser/);
		assert.match(warning.textContent, /Keep important queries saved in another place/);

		//-------------------------------------------
		// Check the position
		assert.ok(warning.nextElementSibling.querySelector("table") !== null, "directly above the table");
		assert.equal(warning.querySelector("button"), null);
	});

	//================================================================
	// The full history has 500 queries, which are shown on 10 pages. The filter
	// finds a single one.
	//================================================================
	it("has pages and a filter", () => {
		//-------------------------------------------
		// Check the pages
		const { page, openHistory, getModal } = open({}, createSaved(500));
		assert.equal(openHistory().length, 50);
		assert.match(getModal().textContent, /500 Items on 10 Pages/);

		//-------------------------------------------
		// Filter the queries
		const filter = getModal().querySelector("input");
		filter.value = "records=499";
		filter.dispatchEvent(new page.window.Event("change", { bubbles: true }));
		assert.deepEqual(getQueries([...getModal().querySelectorAll("tbody tr")]), ["| source empty records=499"]);
	});

	//================================================================
	// The user can look at an old query without losing the current work. The results
	// are shown above the history, and nothing else changes.
	//================================================================
	it("Execute shows the results in an overlay, the history, the editor and its results stay as they are", async () => {
		//-------------------------------------------
		// Execute the query of the editor
		const results = [];
		const opened = open({ query: "| source empty | set MINE=1", onResult: result => results.push(result) }, SAVED);
		const { page, editor, openHistory, getModal, getResult, getSaved } = opened;
		await editor.execute();
		const [before, saved] = [getResult(), getSaved()];

		//-------------------------------------------
		// Execute a query of the history
		findButton(openHistory()[1], "Execute").click();
		await wait();

		//-------------------------------------------
		// Check the overlay
		assert.match(getOverlay(page).textContent, /from the history/);
		assert.equal(getOverlay(page).querySelectorAll("tbody tr").length, 1);
		const { position, bottom, left, right, height } = page.window.getComputedStyle(getOverlay(page));
		assert.deepEqual({ position, bottom, left, right, height }, { position: "fixed", bottom: "0px", left: "0px", right: "0px", height: "50vh" });
		// above the history
		assert.equal(getOverlay(page), page.document.body.lastElementChild);

		//-------------------------------------------
		// Check that everything else is the same as before
		assert.equal(getModal().querySelectorAll("tbody tr").length, 2);
		assert.equal(editor.getQuery(), "| source empty | set MINE=1");
		assert.equal(getResult(), before);
		assert.equal(results.length, 1);
		assert.deepEqual(getSaved(), saved);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Closes the results while the query is still running. The chart must not be
	// created afterwards.
	//================================================================
	it("Execute shows the loader, results that were closed in the meantime are not created", async () => {
		//-------------------------------------------
		// Execute a query with a chart
		const chart = JSON.stringify([{ time: 1, query: "| source random records=5 | chart x=TIME y=VALUE" }]);
		const { page, openHistory } = open({}, chart);
		const [row] = openHistory();
		findButton(row, "Execute").click();
		assert.equal(getOverlay(page).querySelector(".cfwq-loader").textContent, "Loading ...");

		//-------------------------------------------
		// Close the results before they are ready
		pressEscape(page);
		assert.equal(getOverlay(page), null);
		await wait();
		assert.equal(Object.keys(page.window.Chart.instances).length, 0);
	});

	//================================================================
	// A query of the history is executed under the same conditions as a query of the
	// editor.
	//================================================================
	it("Execute uses the data, the parameters and the time frame of the editor", async () => {
		const saved = JSON.stringify([{ time: 1, query: "| source direct | set P=param('p') MINUTES=round((latest()-earliest())/60000)" }]);
		const { page } = await executeFirst({ data: [{ NAME: "own data" }], params: { p: "own parameter" }, timeframe: { offset: "2-h" } }, saved);
		assert.deepEqual([...getOverlay(page).querySelectorAll("tbody td")].map(cell => cell.textContent), ["own data", "own parameter", "120"]);
	});

	//================================================================
	// Executes a second query, which has a mistake. There is only one overlay, and
	// it shows the message.
	//================================================================
	it("another query replaces the results, messages are shown too", async () => {
		const { page, rows } = await executeFirst({}, JSON.stringify([{ time: 2, query: QUERY }, { time: 1, query: "| unknowncommand" }]));
		mouseDown(page, findButton(rows[1], "Execute"));
		findButton(rows[1], "Execute").click();
		await wait();
		assert.equal(page.document.querySelectorAll(".cfwq-lower-half").length, 1);
		assert.match(getOverlay(page).querySelector(".cfwq-message").textContent, /unknowncommand/);
	});

	//================================================================
	// All ways to close the overlay with the results. A click on the results does
	// not close them, and the history stays open.
	//================================================================
	it("the results are closed by a click outside, by Escape and by their button, the history stays open", async () => {
		//-------------------------------------------
		// Ways to close the results
		const closings = [
			  page => mouseDown(page, page.document.querySelector(".cfwq-modal h3"))
			, page => mouseDown(page, page.document.querySelector(".cfwq-modal-overlay"))
			, page => pressEscape(page)
			, page => getOverlay(page).querySelector(".cfwq-modal-close").click()
		];
		for(const closeResults of closings) {
			//-------------------------------------------
			// Click on the results: nothing happens
			const { page, getModal } = await executeFirst();
			mouseDown(page, getOverlay(page).querySelector("td"));
			assert.ok(getOverlay(page) !== null, "a click on the results");

			//-------------------------------------------
			// Close the results
			closeResults(page);
			assert.equal(getOverlay(page), null);
			assert.ok(getModal() !== null);

			//-------------------------------------------
			// The next time the history is closed
			pressEscape(page);
			assert.equal(getModal(), null);
		}
	});

	//================================================================
	// Opens the window for the print view from the results. Escape has to close the
	// windows one after the other, beginning with the one on top.
	//================================================================
	it("a window opened from the results is above them, and is closed first", async () => {
		//-------------------------------------------
		// Open another window
		const { page } = await executeFirst({}, JSON.stringify([{ time: 1, query: "| source empty | set A=1 | display print=true" }]));
		findButton(getOverlay(page), "Print").click();
		assert.equal(page.document.querySelectorAll(".cfwq-modal").length, 2);
		mouseDown(page, [...page.document.querySelectorAll(".cfwq-modal h3")].at(-1));
		assert.ok(getOverlay(page) !== null);

		//-------------------------------------------
		// Close the window, then the results
		pressEscape(page);
		assert.equal(page.document.querySelectorAll(".cfwq-modal").length, 1);
		assert.ok(getOverlay(page) !== null);
		pressEscape(page);
		assert.equal(getOverlay(page), null);
	});

	//================================================================
	// Closes the history with its button and by 'Edit'. The overlay and the chart
	// have to be removed with it.
	//================================================================
	it("closing the history also closes the results, no charts are left", async () => {
		const chart = JSON.stringify([{ time: 1, query: "| source random records=5 | chart x=TIME y=VALUE" }]);
		for(const close of [modal => modal.querySelector(".cfwq-modal-close").click(), modal => findButton(modal, "Edit").click()]) {
			const { page, getModal } = await executeFirst({}, chart);
			assert.equal(Object.keys(page.window.Chart.instances).length, 1);
			close(getModal());
			assert.equal(getModal(), null);
			assert.equal(getOverlay(page), null);
			assert.equal(Object.keys(page.window.Chart.instances).length, 0);
			assert.deepEqual(page.errors, []);
		}
	});

	//================================================================
	// The query can be changed before it is executed. The query that was in the
	// editor before is not lost.
	//================================================================
	it("Edit copies the query to the editor and does not execute it, undo restores the previous one", async () => {
		//-------------------------------------------
		// Copy the query
		const { editor, openHistory, getModal, getResult } = open({ query: "mine" }, SAVED);
		findButton(openHistory()[0], "Edit").click();
		assert.equal(getModal(), null);
		assert.equal(editor.getQuery(), QUERY);
		assert.equal(editor.codeMirror.hasFocus(), true);

		//-------------------------------------------
		// Check that it was not executed
		await wait();
		assert.equal(getResult(), "");

		//-------------------------------------------
		// Restore the previous query
		editor.codeMirror.undo();
		assert.equal(editor.getQuery(), "mine");
	});

	//================================================================
	// A query that looks like HTML must not be executed as such when it is shown in
	// the table.
	//================================================================
	it("shows queries as text", () => {
		const { page, openHistory } = open({}, JSON.stringify([{ time: 1, query: EVIL }]));
		const [row] = openHistory();
		assert.equal(row.cells[1].textContent, EVIL);
		assert.equal(row.querySelector("img, script"), null);
		assert.equal(page.window.isHacked, undefined);
	});

	//================================================================
	// A click on an example of the example page counts as an execution by the user,
	// so the query is in the history.
	//================================================================
	it("contains the examples of index.html after a click on them", async () => {
		//-------------------------------------------
		// Click on an example
		const { document, errors } = openExamplePage();
		await wait(200);
		const button = [...document.querySelectorAll("#examples-your-data .samples button")].find(({ textContent }) => textContent === "JSON");
		button.click();
		await wait(200);

		//-------------------------------------------
		// Check the history
		findButton(document.getElementById("editor"), "History").click();
		assert.equal(document.querySelectorAll(".cfwq-modal tbody tr").length, 1);
		assert.deepEqual(errors, []);
	});
});
