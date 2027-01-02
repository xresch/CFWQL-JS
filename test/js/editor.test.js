/**************************************************************************************************************
 * Tests for the editor, the time frame picker, the history, the content assist, the highlighting and the manual.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { addVersion } from "../../scripts/version.mjs";
import { ALL_LIBRARIES, createPage, EVIL, openExamplePage, simulateVisibility } from "../support/page.js";

const wait = (millis = 80) => new Promise(resolve => setTimeout(resolve, millis));
/** Finds a button by its text, or by the name of its icon. */
const findButton = (parent, name) => [...parent.querySelectorAll("button")].find(button => (button.textContent || button.getAttribute("aria-label")) === name);

function create(options = {}, libraries = ALL_LIBRARIES) {
	const page = createPage(libraries);
	const editor = page.CFWQuery.createEditor(page.target, options);
	/** Executes what is defined for a combination of keys. */
	const press = name => editor.codeMirror.getOption("extraKeys")[name]();
	return { page, editor, press, codeMirror: editor.codeMirror };
}

/*****************************************************************************************************
 * The editor that is created with CFWQuery.createEditor(): executing queries, the loader, keyboard
 * shortcuts, fullscreen and missing libraries.
 *****************************************************************************************************/
describe("editor", () => {

	//================================================================
	// Creates an editor with data and parameters. The result is returned, handed
	// over to the function onResult and shown below the editor.
	//================================================================
	it("executes the query with data and parameters and shows the result", async () => {
		const results = [];
		const { page, editor } = create({ query: "| source direct | filter V > param('min')", data: [{ V: 1 }, { V: 5 }], params: { min: 3 }, onResult: result => results.push(result) });
		const result = await editor.execute();
		assert.equal(result.payload[0].records.length, 1);
		assert.deepEqual(results, [result]);
		assert.equal(page.target.querySelector(".cfwq-editor-results tbody td").textContent, "5");
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// The container can be a selector or a jQuery object. A second editor replaces
	// the first one, and a wrong selector throws an exception.
	//================================================================
	it("accepts a selector and a jQuery object, throws an error if the container does not exist", () => {
		const page = createPage();
		assert.ok(page.CFWQuery.createEditor("#target").getQuery() === "");
		assert.ok(page.CFWQuery.createEditor(page.$("#target"), { query: "x" }).getQuery() === "x");
		assert.equal(page.target.querySelectorAll(".CodeMirror").length, 1);
		assert.throws(() => page.CFWQuery.createEditor("#unknown"), /does not exist/);
	});

	//================================================================
	// The button 'Execute' is highlighted if the query was changed since the last
	// execution. It cannot be used while a query is running.
	//================================================================
	it("button: disabled while a query is running, highlighted after changes", async () => {
		//-------------------------------------------
		// Change the query
		const { page, editor } = create({ query: "| source empty" });
		const button = page.target.querySelector(".cfwq-execute");
		assert.equal(button.classList.contains("cfwq-highlight"), false);
		editor.setQuery("| source empty records=2");
		assert.equal(button.classList.contains("cfwq-highlight"), true);

		//-------------------------------------------
		// Execute the query twice
		const running = editor.execute();
		assert.equal(button.disabled, true);
		assert.equal(await editor.execute(), null, "a second execution is ignored");

		//-------------------------------------------
		// Check the button after the execution
		await running;
		assert.equal(button.disabled, false);
		assert.equal(button.classList.contains("cfwq-highlight"), false);
	});

	//================================================================
	// While a query is running, the user has to see that something happens. Existing
	// results stay visible behind the loader.
	//================================================================
	it("shows a spinning cog and 'Loading ...' while a query is running", async () => {
		//-------------------------------------------
		// Prepare Editor
		const { page, editor } = create({ query: "| source empty | set A='first'" });
		const results = page.target.querySelector(".cfwq-editor-results");
		const readLoaders = element => [...element.querySelectorAll(".cfwq-loader")].map(loader => loader.textContent);

		//-------------------------------------------
		// First execution: only the loader
		const first = editor.execute();
		assert.deepEqual(readLoaders(results), ["Loading ..."]);
		assert.equal(results.getAttribute("aria-busy"), "true");
		assert.equal(results.querySelectorAll(".cfwq-loader .cfwq-icon-cog.cfwq-spin").length, 1);
		assert.equal(results.querySelector(".cfwq-loader-overlay"), null, "there is nothing to cover");
		await first;
		assert.deepEqual(readLoaders(results), []);
		assert.equal(results.getAttribute("aria-busy"), "false");

		//-------------------------------------------
		// Second execution: the loader covers the results
		editor.setQuery("| source empty | set A='second'");
		const second = editor.execute();
		assert.equal(results.querySelectorAll(".cfwq-loader-overlay").length, 1);
		assert.match(results.textContent, /first/, "the previous results are visible in the background");
		// the query can be changed in the meantime
		editor.setQuery("| source empty | set A='third'");

		//-------------------------------------------
		// Check the results of the second execution
		await second;
		assert.deepEqual(readLoaders(results), []);
		assert.match(results.textContent, /second/);
		assert.ok(page.target.querySelector(".cfwq-execute").classList.contains("cfwq-highlight"));
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// The loader must never stay forever: not if the code of the website throws an
	// error, and not if the results are shown in another element.
	//================================================================
	it("the loader is removed after a problem, and is shown in the option resultElement", async () => {
		//-------------------------------------------
		// Error in the code of the website
		const broken = create({ query: "| source empty", onResult: () => { throw new Error("problem of the website"); } });
		await assert.rejects(() => broken.editor.execute(), /problem of the website/);
		assert.equal(broken.page.target.querySelector(".cfwq-loader"), null);

		//-------------------------------------------
		// Results in another element
		const page = createPage();
		const other = page.document.body.appendChild(page.document.createElement("section"));
		const editor = page.CFWQuery.createEditor(page.target, { query: "| source empty | set A='here'", resultElement: other });
		const running = editor.execute();
		assert.equal(other.querySelectorAll(".cfwq-loader").length, 1);
		await running;
		assert.equal(other.querySelector(".cfwq-loader"), null);

		//-------------------------------------------
		// Editor is removed while the query is running
		const text = other.textContent;
		editor.setQuery("| source empty | set A='too late'");
		const late = editor.execute();
		editor.destroy();
		await late;
		assert.equal(other.textContent, text);
	});

	//================================================================
	// The keyboard shortcut executes the query. The option resultElement defines
	// another element of the page for the results.
	//================================================================
	it("Ctrl+Enter executes, results can be shown in another element", async () => {
		const page = createPage();
		const other = page.document.body.appendChild(page.document.createElement("section"));
		const editor = page.CFWQuery.createEditor(page.target, { query: "| source json data='[{\"A\": \"here\"}]'", resultElement: other });
		editor.codeMirror.getOption("extraKeys")["Ctrl-Enter"]();
		await wait();
		assert.match(other.textContent, /here/);
	});

	//================================================================
	// Every execution replaces the chart of the previous one. After the editor was
	// destroyed, no chart is left and nothing can be executed.
	//================================================================
	it("executing multiple times does not leave charts behind", async () => {
		const { page, editor } = create({ query: "| source random records=5 | chart x=TIME y=VALUE" });
		for(let i = 0; i < 3; i++) { await editor.execute(); }
		assert.equal(Object.keys(page.window.Chart.instances).length, 1);
		editor.destroy();
		assert.equal(Object.keys(page.window.Chart.instances).length, 0);
		assert.equal(await editor.execute(), null);
	});

	//================================================================
	// Keyboard shortcuts for the lines of the query, for a single line and for a
	// selection of multiple lines.
	//================================================================
	it("duplicates and moves lines", () => {
		//-------------------------------------------
		// Duplicate a line
		const { codeMirror, press } = create({ query: "a\nb\nc" });
		codeMirror.setCursor(1, 1);
		press("Ctrl-Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nb\nc");
		assert.equal(codeMirror.getCursor().line, 2);

		//-------------------------------------------
		// Move a line down
		press("Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nc\nb");
		press("Alt-Down");
		assert.equal(codeMirror.getValue(), "a\nb\nc\nb", "last line");

		//-------------------------------------------
		// Move the selected lines up
		codeMirror.setSelection({ line: 2, ch: 0 }, { line: 3, ch: 1 });
		press("Alt-Up");
		press("Alt-Up");
		press("Alt-Up");
		assert.equal(codeMirror.getValue(), "c\nb\na\nb");

		//-------------------------------------------
		// Duplicate the selected lines
		press("Ctrl-Alt-Up");
		assert.equal(codeMirror.getValue(), "c\nb\nc\nb\na\nb");
		assert.equal(codeMirror.getCursor("from").line, 0);
	});

	//================================================================
	// The Tab key is used to indent. Users without a mouse can press Esc before, so
	// that Tab moves to the next element of the page.
	//================================================================
	it("Tab indents, after Esc it leaves the editor", () => {
		//-------------------------------------------
		// Indent a line and a selection
		const { codeMirror, press, page } = create({ query: "a\nb" });
		codeMirror.setCursor(0, 0);
		press("Tab");
		assert.equal(codeMirror.getValue(), "\ta\nb");
		codeMirror.setSelection({ line: 0, ch: 0 }, { line: 1, ch: 1 });
		press("Tab");
		assert.equal(codeMirror.getValue(), "\t\ta\n\tb");
		press("Shift-Tab");
		assert.equal(codeMirror.getValue(), "\ta\nb");

		//-------------------------------------------
		// Leave the editor with Esc and Tab
		press("Esc");
		assert.equal(press("Tab"), page.window.CodeMirror.Pass);
		assert.equal(press("Shift-Tab"), page.window.CodeMirror.Pass);

		//-------------------------------------------
		// Tab indents again after typing
		page.window.CodeMirror.signal(codeMirror, "keydown", codeMirror, { key: "x" });
		assert.equal(press("Tab"), undefined);
		assert.match(page.target.querySelector(".cfwq-editor-hint").textContent, /Esc, then Tab: leave the editor/);
	});

	//================================================================
	// A new line starts with the same tabs as the line before.
	//================================================================
	it("new lines keep the indentation", () => {
		const { codeMirror } = create({ query: "\t\ta" });
		codeMirror.setCursor(0, 3);
		codeMirror.execCommand("newlineAndIndent");
		assert.equal(codeMirror.getValue(), "\t\ta\n\t\t");
	});

	//================================================================
	// Turns on the fullscreen, and leaves it with Esc.
	//================================================================
	it("fullscreen", () => {
		const { page, editor, press } = create();
		editor.toggleFullscreen();
		assert.ok(page.target.querySelector(".cfwq-editor.cfwq-fullscreen") !== null);
		press("Esc");
		assert.equal(page.target.querySelector(".cfwq-fullscreen"), null);
	});

	//================================================================
	// In fullscreen, the results have to be visible too. If they are in another
	// element of the page, this element is moved, and has to be back at its place
	// afterwards.
	//================================================================
	it("fullscreen contains the results, also the ones in another element", async () => {
		//-------------------------------------------
		// Results of the editor
		const query = "| source json data='[{\"A\": \"here\"}]'";
		const { page, editor } = create({ query });
		page.window.focus = () => {};	// does not exist in jsdom
		editor.toggleFullscreen();
		await editor.execute();
		assert.match(page.target.querySelector(".cfwq-fullscreen .cfwq-editor-results").textContent, /here/);

		//-------------------------------------------
		// Results in another element of the page
		const section = page.document.body.appendChild(page.document.createElement("section"));
		section.innerHTML = "<p></p><div id='other'></div><p></p>";
		const other = section.querySelector("#other");
		const otherEditor = page.CFWQuery.createEditor(page.target, { query, resultElement: "#other" });

		//-------------------------------------------
		// Leave the fullscreen, or remove the editor
		for(const leave of [() => otherEditor.toggleFullscreen(), () => otherEditor.destroy()]) {
			otherEditor.toggleFullscreen();
			await otherEditor.execute();
			assert.ok(page.target.querySelector(".cfwq-fullscreen").contains(other));
			leave();
			assert.equal(section.children[1], other);
			assert.equal(section.childNodes.length, 3);
			assert.match(other.textContent, /here/);
		}
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// If a needed library is not loaded, the container shows a message that says
	// which one. Without the addon for the suggestions, only these do not work.
	//================================================================
	it("missing libraries: message in the container and an error", () => {
		//-------------------------------------------
		// Libraries the editor cannot work without
		for(const [libraries, title] of [[["jQuery"], "CodeMirror 5"], [[], "jQuery 3"]]) {
			const page = createPage(libraries);
			assert.throws(() => page.CFWQuery.createEditor(page.target), error => error.message.includes("The editor needs the library "+title));
			assert.match(page.target.textContent, /is not loaded/);
		}

		//-------------------------------------------
		// Addon for the suggestions
		const { page, press } = create({}, ALL_LIBRARIES.filter(name => name !== "ShowHint"));
		press("Ctrl-Space");
		assert.match(page.target.querySelector(".cfwq-editor-help").textContent, /needs the addon show-hint/);
	});
});

/*****************************************************************************************************
 * The button in the menu of the editor to select a time frame: presets, relative time, custom time
 * and arrows to shift the time.
 *****************************************************************************************************/
describe("time frame picker", () => {

	const TIMES = "| source empty | set E=earliest() L=latest()";
	const HOUR = 60 * 60 * 1000;

	/** Creates an editor. Every result is added to the list: { E, L }, the time frame that was really used. */
	const open = (options = {}) => {
		const times = [];
		const { page, editor } = create({ query: TIMES, onResult: ({ payload }) => times.push(payload[0].records[0]), ...options });
		const find = selector => page.target.querySelector(".cfwq-timeframe "+selector);
		const findButton = text => [...page.target.querySelectorAll(".cfwq-timeframe button")].find(button => button.textContent === text);
		const isOpen = () => page.window.getComputedStyle(find(".cfwq-timeframe-dropdown")).display !== "none";
		return { page, editor, times, find, findButton, isOpen, toggle: find(".cfwq-timeframe-toggle"), getMessage: () => find(".cfwq-message")?.textContent };
	};
	const assertDuration = ({ E, L }, duration, end = Date.now()) => {
		assert.ok(Math.abs(L - E - duration) < 1000, "duration "+(L-E));
		assert.ok(Math.abs(L - end) < 5000, "end "+(L-end));
	};
	const press = (page, element, key) => element.dispatchEvent(new page.window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

	//================================================================
	// The picker is the first element of the menu. The default is the last hour, and
	// the query really uses it.
	//================================================================
	it("is part of the editor and starts with the last hour, like in the Java project", async () => {
		const { page, editor, times, toggle, isOpen } = open();
		assert.equal(page.target.querySelector(".cfwq-editor-menu").firstElementChild.className, "cfwq-timeframe");
		assert.equal(toggle.textContent, "Last 1 hour");
		assert.equal(isOpen(), false);
		assert.deepEqual({ ...editor.getTimeframe() }, { offset: "1-h" });
		await editor.execute();
		assertDuration(times[0], HOUR);
	});

	//================================================================
	// Without the picker, the query uses the default of 30 minutes, or the time
	// frame that is set by the website.
	//================================================================
	it("can be hidden, then the website defines the time frame", async () => {
		const { page, editor, times } = open({ timeframePicker: false });
		assert.equal(page.target.querySelector(".cfwq-timeframe"), null);
		await editor.execute();
		editor.setOptions({ timeframe: { earliest: 1000, latest: 5000 } });
		assert.deepEqual({ ...editor.getTimeframe() }, { earliest: 1000, latest: 5000 });
		await editor.execute();
		assertDuration(times[0], HOUR / 2);
		assert.deepEqual({ ...times[1] }, { E: 1000, L: 5000 });
	});

	//================================================================
	// Opens the picker and selects a preset. This closes the picker, changes its
	// text and executes the query.
	//================================================================
	it("a preset executes the query with the new time", async () => {
		//-------------------------------------------
		// Open the picker
		const { page, times, toggle, isOpen, findButton } = open();
		toggle.click();
		assert.equal(isOpen(), true);
		assert.equal(toggle.getAttribute("aria-expanded"), "true");
		assert.deepEqual([...page.target.querySelectorAll(".cfwq-timeframe-preset[aria-pressed=true]")].map(button => button.textContent), ["Last 1 hour"]);

		//-------------------------------------------
		// Select a preset
		findButton("Last 7 days").click();
		assert.equal(isOpen(), false);
		assert.equal(toggle.textContent, "Last 7 days");

		//-------------------------------------------
		// Check the time of the query
		await wait();
		assert.equal(times.length, 1);
		assertDuration(times[0], 7 * 24 * HOUR);
	});

	//================================================================
	// Compares the presets with the source code of the Java project, if it is
	// available.
	//================================================================
	it("has all presets of the Java project", () => {
		const { page } = open();
		const file = new URL("../../../src/main/java/com/xresch/cfw/features/core/resources/js/core/cfw_fields.js", import.meta.url);
		const presets = [...page.target.querySelectorAll(".cfwq-timeframe-preset")].map(button => button.dataset.offset);
		assert.equal(presets.length, 18);
		// the Java project is not available if only this folder has been copied
		if(fs.existsSync(file)) { assert.deepEqual(presets, [...fs.readFileSync(file, "utf8").matchAll(/id="time-preset-([^"]+)"/g)].map(match => match[1])); }
	});

	//================================================================
	// The user can enter a number and a unit. Wrong numbers show a message and do
	// not execute the query.
	//================================================================
	it("relative time", async () => {
		//-------------------------------------------
		// Open the section 'Relative Time'
		const { page, times, toggle, find, findButton, getMessage } = open();
		toggle.click();
		findButton("\u203aRelative Time").click();
		const [count, unit] = [find("input[type=number]"), find("select")];
		const confirm = () => count.closest(".cfwq-timeframe-content").querySelector(".cfwq-btn").click();

		//-------------------------------------------
		// Wrong numbers
		unit.value = "d";
		for(const [value, message] of [["", /whole number/], ["0", /at least 1/], ["-3", /at least 1/], ["1.5", /whole number/], ["99999999", /too high/], ["99999999999999", /too high/]]) {
			count.value = value;
			confirm();
			assert.match(getMessage(), message, value);
		}
		assert.equal(times.length, 0);

		//-------------------------------------------
		// Valid number, confirmed with Enter
		count.value = "3";
		press(page, count, "Enter");
		assert.equal(getMessage(), undefined);
		assert.equal(toggle.textContent, "Last 3 days");
		await wait();
		assertDuration(times[0], 3 * 24 * HOUR);
	});

	//================================================================
	// The user can enter the earliest and the latest time. Wrong input shows a
	// message and does not execute the query.
	//================================================================
	it("custom time, in the time zone of the browser", async () => {
		//-------------------------------------------
		// Open the section 'Custom Time'
		const { times, editor, toggle, find, findButton, getMessage, page } = open();
		toggle.click();
		findButton("\u203aCustom Time").click();
		const [earliestDate, latestDate] = page.target.querySelectorAll(".cfwq-timeframe input[type=date]");
		const [earliestTime, latestTime] = page.target.querySelectorAll(".cfwq-timeframe input[type=time]");
		assert.match(earliestDate.value+" "+earliestTime.value, /^\d{4}-\d\d-\d\d \d\d:\d\d$/, "contains the current time");
		const confirm = () => earliestDate.closest(".cfwq-timeframe-content").querySelector(".cfwq-btn").click();

		//-------------------------------------------
		// Wrong input
		[earliestDate.value, earliestTime.value, latestDate.value, latestTime.value] = ["2024-03-05", "08:30", "2024-03-05", "08:30"];
		confirm();
		assert.equal(getMessage(), "Earliest time has to be before latest time.");
		latestTime.value = "";
		confirm();
		assert.match(getMessage(), /Enter a date and a time/);

		//-------------------------------------------
		// Valid input
		latestTime.value = "10:00";
		confirm();
		await wait();
		const expected = { earliest: new Date(2024, 2, 5, 8, 30).getTime(), latest: new Date(2024, 2, 5, 10, 0).getTime() };
		assert.deepEqual({ ...times[0] }, { E: expected.earliest, L: expected.latest });
		assert.deepEqual({ ...editor.getTimeframe() }, expected);
		assert.equal(toggle.textContent, "5 Mar 2024 08:30 to 5 Mar 2024 10:00");

		//-------------------------------------------
		// Opens with the section of the current value
		toggle.click();
		assert.equal(find("[aria-expanded=true].cfwq-timeframe-title").textContent, "\u203aCustom Time");
	});

	//================================================================
	// The arrows beside the picker move the time frame to the past or to the future,
	// as far as it is long.
	//================================================================
	it("the arrows shift the time by its duration", async () => {
		//-------------------------------------------
		// Fixed times
		const { times, editor, find } = open({ timeframe: { earliest: new Date(10 * HOUR), latest: 12 * HOUR } });
		find("[aria-label=Earlier]").click();
		await wait();
		find("[aria-label=Later]").click();
		await wait();
		find("[aria-label=Later]").click();
		await wait();
		assert.deepEqual(times.map(({ E, L }) => [E / HOUR, L / HOUR]), [[8, 10], [10, 12], [12, 14]]);

		//-------------------------------------------
		// Time frame with an offset
		editor.setOptions({ timeframe: { offset: "2-h" } });
		find("[aria-label=Earlier]").click();
		await wait();
		assertDuration(times[3], 2 * HOUR, Date.now() - 2 * HOUR);
	});

	//================================================================
	// The user clicks three times on an arrow while a query is running. Only the
	// last selected time is executed afterwards.
	//================================================================
	it("another time while a query is running: the last one is shown", async () => {
		const { times, editor, find } = open({ timeframe: { earliest: 10 * HOUR, latest: 11 * HOUR } });
		editor.execute();
		for(let i = 0; i < 3; i++) { find("[aria-label=Earlier]").click(); }
		await wait(200);
		assert.deepEqual(times.map(({ E }) => E / HOUR), [10, 7]);
	});

	//================================================================
	// The time frame can be set by the website, when the editor is created and
	// later. Mistakes must not break the picker.
	//================================================================
	it("options: initial value, later changes, time zone, and mistakes", async () => {
		//-------------------------------------------
		// Initial value, the time zone is kept
		const { times, editor, toggle, find, findButton } = open({ timeframe: { offset: "1-y", clientTimezoneOffset: -120 } });
		assert.equal(toggle.textContent, "Last 1 year");
		findButton("Last 5 minutes").click();
		assert.deepEqual({ ...editor.getTimeframe() }, { offset: "5-m", clientTimezoneOffset: -120 });
		await wait();

		//-------------------------------------------
		// Change the option later
		editor.setOptions({ timeframe: { latest: 5 * HOUR } });
		assert.equal(times.length, 1, "setOptions does not execute the query");
		await editor.execute();
		assert.deepEqual({ ...times[1] }, { E: 4.5 * HOUR, L: 5 * HOUR });

		//-------------------------------------------
		// Back to the default
		editor.setOptions({ timeframe: null });
		assert.equal(toggle.textContent, "Last 1 hour");
		editor.setOptions({ params: {} });

		//-------------------------------------------
		// Values that are not a time frame
		editor.setOptions({ timeframe: { offset: EVIL } });
		assert.equal(toggle.textContent, EVIL);
		assert.equal(toggle.children.length, 0);
		const result = await create({ query: TIMES, timeframe: { offset: "abc" } }).editor.execute();
		assert.match(result.messages[0].message, /has to look like '30-m'/);
		find("[aria-label=Earlier]").click();
		assert.equal(editor.getTimeframe().latest - editor.getTimeframe().earliest, HOUR / 2);
	});

	//================================================================
	// The option accepts an instance of the class CFWTimeframe, with and without the
	// picker.
	//================================================================
	it("the option can be an instance of CFWTimeframe", async () => {
		//-------------------------------------------
		// With an offset
		const page = createPage();
		const { CFWTimeframe } = page.CFWQuery;
		const times = [];
		const settings = { query: TIMES, onResult: ({ payload }) => times.push(payload[0].records[0]) };
		const editor = page.CFWQuery.createEditor(page.target, { ...settings, timeframe: new CFWTimeframe().setOffset(2, "h") });
		assert.equal(page.target.querySelector(".cfwq-timeframe-toggle").textContent, "Last 2 hours");
		await editor.execute();
		assertDuration(times[0], 2 * HOUR);

		//-------------------------------------------
		// With fixed times
		editor.setOptions({ timeframe: new CFWTimeframe().setEarliest(1000).setLatest(5000) });
		assert.deepEqual({ ...editor.getTimeframe() }, { earliest: 1000, latest: 5000 });

		//-------------------------------------------
		// Without the picker
		const hidden = page.CFWQuery.createEditor(page.target, { ...settings, timeframePicker: false, timeframe: new CFWTimeframe().setEarliest(1000).setLatest(5000) });
		assert.deepEqual({ ...hidden.getTimeframe() }, { earliest: 1000, latest: 5000 });
		await hidden.execute();
		assert.deepEqual({ ...times[1] }, { E: 1000, L: 5000 });
	});

	//================================================================
	// If the website creates the queries itself, their time frame is shown in the
	// picker. It is replaced as soon as the user selects another one.
	//================================================================
	it("an own function createQuery can define the time frame, until the user chooses another one", async () => {
		//-------------------------------------------
		// Create the editor
		const page = createPage();
		const times = [];
		const editor = page.CFWQuery.createEditor(page.target, {
			  query: TIMES
			, createQuery: query => new page.CFWQuery(query).timeframe({ offset: "12-h" })
			, onResult: ({ payload }) => times.push(payload[0].records[0])
		});

		//-------------------------------------------
		// Time frame of the website
		await editor.execute();
		assertDuration(times[0], 12 * HOUR);
		assert.equal(page.target.querySelector(".cfwq-timeframe-toggle").textContent, "Last 12 hours");

		//-------------------------------------------
		// Time frame of the user
		page.target.querySelector("[data-offset='2-d']").click();
		await wait();
		assertDuration(times[1], 48 * HOUR);
	});

	//================================================================
	// Escape and a click next to the picker close it, a click inside does not.
	// Nothing may be left after the editor was removed.
	//================================================================
	it("is closed with Escape and with a click next to it", () => {
		//-------------------------------------------
		// Close with Escape
		const { page, editor, toggle, find, isOpen } = open();
		toggle.click();
		press(page, find("input"), "Escape");
		assert.equal(isOpen(), false);
		assert.equal(page.document.activeElement, toggle);

		//-------------------------------------------
		// Close with a click
		toggle.click();
		find(".cfwq-timeframe-title").dispatchEvent(new page.window.MouseEvent("mousedown", { bubbles: true }));
		assert.equal(isOpen(), true);
		page.document.body.dispatchEvent(new page.window.MouseEvent("mousedown", { bubbles: true }));
		assert.equal(isOpen(), false);

		//-------------------------------------------
		// Remove the editor while the picker is open
		toggle.click();
		editor.destroy();
		page.document.body.dispatchEvent(new page.window.MouseEvent("mousedown", { bubbles: true }));
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// A button of 'formatquery' opens a window with an own editor. It has to start
	// with the time frame of the query that has created the button.
	//================================================================
	it("queries of buttons start with the time frame of the first query, Escape closes the picker before the window", async () => {
		//-------------------------------------------
		// Prepare a query with a button
		const page = createPage();
		const data = [{ SUB: { format: "subquery", label: "Open", query: TIMES } }];
		const openButton = async timeframe => {
			new page.CFWQuery("| source direct | formatfield SUB=['special']").data(data).timeframe(timeframe).execute(page.target);
			page.target.querySelector("tbody button").click();
			await wait(150);
			return page.document.querySelector(".cfwq-modal .cfwq-timeframe-toggle");
		};

		//-------------------------------------------
		// Default time frame
		assert.equal((await openButton()).textContent, "Last 30 minutes");
		page.document.querySelector(".cfwq-modal-close").click();

		//-------------------------------------------
		// Fixed time frame
		const toggle = await openButton({ earliest: new Date(2020, 0, 1).getTime(), latest: new Date(2021, 0, 1).getTime() });
		assert.equal(toggle.textContent, "1 Jan 2020 to 1 Jan 2021");
		assert.match(page.document.querySelector(".cfwq-modal .cfwq-editor-results").textContent, new RegExp(new Date(2020, 0, 1).getTime()+"|2020-01-01"));

		//-------------------------------------------
		// Close the picker, then the window
		toggle.click();
		press(page, toggle, "Escape");
		assert.ok(page.document.querySelector(".cfwq-modal") !== null);
		press(page, toggle, "Escape");
		assert.equal(page.document.querySelector(".cfwq-modal"), null);
	});

	//================================================================
	// If a chart informs about a zoom, the visible time is used as the new time
	// frame. Events without valid times are ignored.
	//================================================================
	it("zooming a chart with zoomrefresh=true selects the visible time", async () => {
		//-------------------------------------------
		// Prepare Editor
		const { page, editor, times } = open();
		await editor.execute();
		const zoom = detail => page.target.querySelector(".cfwq-editor-results").firstElementChild
				.dispatchEvent(new page.window.CustomEvent("cfwquery:zoom", { bubbles: true, detail }));

		//-------------------------------------------
		// Zoom with valid and with missing times
		zoom({ earliest: 1000.7, latest: 5000.2 });
		await wait();
		zoom({ earliest: undefined, latest: 5000 });
		await wait();
		assert.deepEqual(times.slice(1).map(({ E, L }) => [E, L]), [[1000, 5000]]);
	});
});

/*****************************************************************************************************
 * The buttons with icons, and the links to queries: ?cfwquery={query}
 *****************************************************************************************************/
describe("query links", () => {

	const ADDRESS = "https://example.test/page";
	const POPUP_TEXT = "Link Copied to Clipboard";

	/** Opens a page of a website. Everything that is copied is added to the array "copied". */
	function open(address = ADDRESS, beforeLoad = () => {}) {
		const copied = [];
		const page = createPage(ALL_LIBRARIES, { url: address, beforeLoad: window => {
			window.navigator.clipboard = { writeText: async text => { copied.push(text); } };
			beforeLoad(window);
		} });
		const getPopups = () => [...page.document.querySelectorAll(".cfwq-info")].map(element => element.textContent);
		return { ...page, copied, getPopups };
	}

	/** Clicks on the button and returns the link. */
	async function copyLink(page) {
		findButton(page.target, "Copy Link").click();
		await wait(10);
		return page.copied.at(-1);
	}

	/*****************************************************************************************************
	 * Expected A1: the link opens the same page, with the query in the first editor.
	 *****************************************************************************************************/
	describe("link", () => {

		//================================================================
		// Copies the link of a query and opens it, like another user would do it.
		//================================================================
		it("opens the same page with exactly the same query", async () => {
			const queries = [
				  "| source random records=5"
				, "# Comment: 100% & more? a+b = c; #2\n| source random records=5\n| set\n\tTEXT = \"a \\\\ b\"\n\n"
				, "| source text data='äöü 漢字 🍰' | filter A == `x` OR (B != 'y')"
				, EVIL
			];
			for(const query of queries) {
				const page = open();
				page.CFWQuery.createEditor(page.target, { query });
				const link = await copyLink(page);
				assert.ok(link.startsWith(ADDRESS+"?cfwquery="), link);
				assert.match(link, /^[\w:/.?=%+*-]+$/, "programs recognize all of it as a link");

				const linked = open(link);
				const editor = linked.CFWQuery.createEditor(linked.target, { query: "| source empty" });
				assert.equal(editor.getQuery(), query);
				assert.equal(linked.window.isHacked, undefined);
				assert.deepEqual(linked.errors, []);
			}
		});

		//================================================================
		// The link contains the text that is in the editor, not the one that was executed.
		//================================================================
		it("keeps the other parameters, and replaces the query of a previous link", async () => {
			//-------------------------------------------
			// Add to other parameters
			const page = open(ADDRESS+"?a=1+2%20&cfwqueryPage=command|sort&b#part|x");
			const editor = page.CFWQuery.createEditor(page.target, { query: "| source empty" });
			assert.equal(await copyLink(page), ADDRESS+"?a=1+2%20&cfwqueryPage=command|sort&b&cfwquery=%7C+source+empty#part|x");

			//-------------------------------------------
			// Open the link, change the query and copy it again
			const linked = open(page.copied[0]);
			const linkedEditor = linked.CFWQuery.createEditor(linked.target);
			assert.equal(linkedEditor.getQuery(), editor.getQuery());
			linkedEditor.setQuery("other");
			assert.equal(await copyLink(linked), ADDRESS+"?a=1+2%20&cfwqueryPage=command|sort&b&cfwquery=other#part|x");

			//-------------------------------------------
			// Without a query
			linkedEditor.setQuery("");
			assert.equal(await copyLink(linked), ADDRESS+"?a=1+2%20&cfwqueryPage=command|sort&b#part|x");
		});

		//================================================================
		// A link can come from anybody. Therefore the query is only executed by the
		// user, also if the website executes its own query.
		//================================================================
		it("only the first editor gets the query, and does not execute it", async () => {
			//-------------------------------------------
			// Create two editors
			const page = open(ADDRESS+"?cfwquery=%7C+source+random+records%3D3");
			const results = [];
			const create = () => {
				const container = page.document.createElement("div");
				page.target.append(container);
				return page.CFWQuery.createEditor(container, { query: "| source empty", execute: true, onResult: result => results.push(result) });
			};
			const [first, second] = [create(), create()];
			await wait();
			assert.equal(first.getQuery(), "| source random records=3");
			assert.equal(second.getQuery(), "| source empty");
			assert.equal(results.length, 1, "only the query of the website was executed");

			//-------------------------------------------
			// The button shows that the query has to be executed
			assert.ok(page.target.querySelector(".cfwq-execute").classList.contains("cfwq-highlight"));
			assert.equal((await first.execute()).payload[0].records.length, 3);
		});

		//================================================================
		// Addresses without a query do not change anything.
		//================================================================
		it("without a query, the editor contains the one of the website", () => {
			for(const search of ["", "?cfwquery", "?cfwquery=", "?a=1", "?cfwqueryPage=command|sort", "#?cfwquery=x"]) {
				const page = open(ADDRESS+search);
				assert.equal(page.CFWQuery.createEditor(page.target, { query: "| source empty" }).getQuery(), "| source empty", search);
			}
		});

		//================================================================
		// The pages of this project: copies a link, opens the page with it and executes
		// the query.
		//================================================================
		it("works with index.html, index-noManual.html and index-bundle.html", async () => {
			for(const file of ["index.html", "index-noManual.html", "index-bundle.html"]) {
				//-------------------------------------------
				// Copy Link
				const copied = [];
				const page = openExamplePage({ file, beforeLoad: window => { window.navigator.clipboard = { writeText: async text => { copied.push(text); } }; } });
				page.evaluate("editor").setQuery("| source random records=4\n| keep FIRSTNAME");
				findButton(page.document.getElementById("editor"), "Copy Link").click();
				await wait();

				//-------------------------------------------
				// Open Link
				const linked = openExamplePage({ file, search: new URL(copied[0]).search });
				await wait();
				const editor = linked.evaluate("editor");
				assert.equal(editor.getQuery(), "| source random records=4\n| keep FIRSTNAME");
				assert.equal(linked.document.querySelector("#editor .cfwq-results"), null, "is not executed");
				assert.equal(linked.document.querySelector(".samples button[aria-pressed=true]"), null, "no example is marked");

				//-------------------------------------------
				// Execute
				findButton(linked.document.getElementById("editor"), "Execute").click();
				await wait(200);
				assert.equal(linked.document.querySelectorAll("#editor tbody tr").length, 4);
				assert.deepEqual(linked.errors, []);
			}
		});
	});

	/*****************************************************************************************************
	 * Expected A2: a short text tells that the link was copied.
	 *****************************************************************************************************/
	describe("popup", () => {

		//================================================================
		// Clicks twice: there is only one popup, and it disappears by itself.
		//================================================================
		it("is shown after a click, and disappears by itself", async () => {
			// the popup disappears after a much shorter time than normal
			const page = open(ADDRESS, window => {
				const setTimeout = window.setTimeout;
				window.setTimeout = (callback, millis, ...others) => setTimeout(callback, Math.min(millis, 200), ...others);
			});
			page.CFWQuery.createEditor(page.target, { query: "| source empty" });
			assert.deepEqual(page.getPopups(), []);

			await copyLink(page);
			await copyLink(page);
			assert.deepEqual(page.getPopups(), [POPUP_TEXT]);
			assert.equal(page.document.querySelector(".cfwq-info").getAttribute("role"), "status");

			await wait(400);
			assert.deepEqual(page.getPopups(), []);
		});

		//================================================================
		// Browsers only have the clipboard for https and localhost. Otherwise the text
		// is copied from a field, if this is permitted.
		//================================================================
		it("copies without the clipboard of the browser, and tells if it is not possible", async () => {
			for(const isPermitted of [true, false]) {
				const selected = [];
				const page = open(ADDRESS, window => {
					window.navigator.clipboard = undefined;
					window.document.execCommand = name => {
						selected.push([name, window.document.activeElement.value]);
						return isPermitted;
					};
				});
				page.CFWQuery.createEditor(page.target, { query: "x" });
				const button = findButton(page.target, "Copy Link");
				button.focus();
				button.click();
				await wait(10);

				assert.deepEqual(selected, [["copy", ADDRESS+"?cfwquery=x"]]);
				assert.deepEqual(page.getPopups(), [isPermitted ? POPUP_TEXT : "The browser does not permit to copy the link"]);
				assert.equal(page.document.activeElement, button, "the focus stays on the button");
				assert.equal(page.document.querySelector("body > textarea"), null);
			}
		});
	});

	//================================================================
	// The buttons have an icon and a name, but no text. The one for the fullscreen
	// shows what the next click does.
	//================================================================
	it("buttons with icons", () => {
		const { page, editor } = create({ query: "| source empty" });
		const getButtons = () => [...page.target.querySelectorAll(".cfwq-btn-icon")];
		const getIcons = () => getButtons().map(button => [button.dataset.icon, button.title, button.getAttribute("aria-label"), button.textContent]);
		const others = [["history", "History", "History", ""], ["book", "Manual", "Manual", ""], ["link", "Copy Link", "Copy Link", ""]];
		assert.deepEqual(getIcons(), [["fullscreen", "Fullscreen", "Fullscreen", ""], ...others]);

		for(const button of getButtons()) {
			assert.match(page.window.getComputedStyle(button).getPropertyValue("--cfwq-icon"), /^url\("data:image\/svg\+xml,/, button.title);
		}

		findButton(page.target, "Fullscreen").click();
		assert.equal(editor.isFullscreen(), true);
		assert.deepEqual(getIcons(), [["fullscreen-exit", "Exit Fullscreen", "Exit Fullscreen", ""], ...others]);
		findButton(page.target, "Exit Fullscreen").click();
		assert.equal(editor.isFullscreen(), false);
		assert.deepEqual(getIcons(), [["fullscreen", "Fullscreen", "Fullscreen", ""], ...others]);
	});
});

/*****************************************************************************************************
 * The last queries of the user, which are saved in the browser and shown with the button 'History'.
 *****************************************************************************************************/
describe("history", () => {

	const KEY = "cfwquery-history";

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
	describe("saved queries", () => {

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
	describe("window", () => {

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
});

/*****************************************************************************************************
 * The suggestions which are opened with Ctrl+Space, and the area with the description of the
 * selected suggestion.
 *****************************************************************************************************/
describe("content assist", () => {

	const getHints = page => [...page.document.querySelectorAll(".CodeMirror-hint")];
	const open = (query, position = query.length) => {
		const { page, editor, codeMirror, press } = create({ query });
		codeMirror.setCursor(codeMirror.posFromIndex(position));
		press("Ctrl-Space");
		return { page, editor, codeMirror, hints: getHints(page).map(element => element.querySelector("b").textContent), help: page.target.querySelector(".cfwq-editor-help") };
	};

	//================================================================
	// The suggestions depend on the position of the cursor: commands after a pipe,
	// sources after the command source, parameters and functions.
	//================================================================
	it("suggests commands, sources, parameters and functions", () => {
		assert.deepEqual(open("").hints, ["source"]);
		assert.ok(open("| sor").hints.includes("sort"));
		const { page, hints } = open("| source ");
		assert.ok(hints.includes("random"));
		assert.deepEqual(hints, [...page.CFWQuery.internals.CFWQueryRegistry.getSourceList().keySet()]);
		assert.ok(open("| source random | filter f:").hints.includes("abs()"));
		const filtered = open("| source random | filter f:arrayl").hints;
		assert.ok(filtered.includes("arraylookup()"));
		assert.ok(!filtered.includes("abs()"));
		assert.match(open("| source json ").help.textContent, /timeformat/);
		assert.match(open("| source random | sort ").help.textContent, /reversenulls/);
	});

	//================================================================
	// A click on a suggestion replaces the word at the cursor, the text behind it is
	// not changed.
	//================================================================
	it("inserts the selected entry at the cursor", () => {
		const { page, codeMirror } = open("| source random | filter f:arrayl > 1", "| source random | filter f:arrayl".length);
		page.document.querySelector(".CodeMirror-hint").dispatchEvent(new page.window.MouseEvent("click", { bubbles: true }));
		assert.equal(codeMirror.getValue(), "| source random | filter arraylookup( > 1");
		assert.equal(codeMirror.getCursor().ch, "| source random | filter arraylookup(".length);
	});

	//================================================================
	// The description contains a button that opens the page of the manual.
	//================================================================
	it("shows the manual page of the selected entry", () => {
		const { page, help } = open("| source rand");
		assert.match(help.textContent, /Manual: random/);
		[...help.querySelectorAll("button")].find(button => button.textContent === "Manual: random").click();
		assert.match(page.document.querySelector(".cfwq-modal h1").textContent, /Source: random/);
	});

	/*****************************************************************************************************
	 * The description covers the lower half of the page. Checks where it is, and when it is closed.
	 *****************************************************************************************************/
	describe("description, an overlay on the lower half of the page", () => {

		const isVisible = ({ page, help }) => page.window.getComputedStyle(help).display !== "none" && help.textContent !== "";
		const click = (page, element) => element.dispatchEvent(new page.window.MouseEvent("click", { bubbles: true, cancelable: true }));
		const pressEscape = ({ page, codeMirror }) => {
			const event = new page.window.KeyboardEvent("keydown", { key: "Escape", keyCode: 27, bubbles: true, cancelable: true });
			codeMirror.getInputField().dispatchEvent(event);
		};
		/** Opens the description, in fullscreen if it is defined. */
		const openHelp = (isFullscreen = false) => {
			const opened = open("| source rand");
			opened.page.window.focus = () => {};	// does not exist in jsdom
			opened.editor.toggleFullscreen(isFullscreen);
			assert.equal(isVisible(opened), true);
			return opened;
		};

		//================================================================
		// The overlay has the full width and half of the height of the window, both on
		// the page and in fullscreen.
		//================================================================
		it("is fixed at the bottom and does not need space in the editor", () => {
			for(const isFullscreen of [false, true]) {
				const { page, help } = openHelp(isFullscreen);
				const { position, bottom, left, right, height } = page.window.getComputedStyle(help);
				assert.deepEqual({ position, bottom, left, right, height }, { position: "fixed", bottom: "0px", left: "0px", right: "0px", height: "50vh" });
			}
		});

		//================================================================
		// If the line of the cursor would be behind the overlay, the page is scrolled.
		// Otherwise, and in fullscreen, it stays where it is.
		//================================================================
		it("does not cover the line of the cursor: the page is scrolled as far as needed", () => {
			//-------------------------------------------
			// Remember how far the page is scrolled
			const { page, editor, codeMirror } = openHelp();
			const scrolled = [];
			page.window.scrollBy = options => scrolled.push(options);

			//-------------------------------------------
			// Show the suggestions for a cursor at a given position
			const show = (bottom, isFullscreen) => {
				scrolled.length = 0;
				editor.toggleFullscreen(isFullscreen);
				const getCoordinates = codeMirror.cursorCoords;
				codeMirror.cursorCoords = () => ({ left: 0, right: 0, top: bottom - 20, bottom });
				editor.showSuggestions();
				codeMirror.cursorCoords = getCoordinates;
				return scrolled.map(({ top }) => top);
			};

			//-------------------------------------------
			// Check different positions
			const half = page.window.innerHeight / 2;
			assert.deepEqual(show(half + 200, false), [230]);
			assert.deepEqual(show(half - 30, false), []);
			assert.deepEqual(show(half + 200, true), []);
		});

		//================================================================
		// Clicks into the page, the results or the editor close the overlay. A click on
		// the overlay itself does not, so that text can be selected.
		//================================================================
		it("is closed by a click outside, also in fullscreen, but not by a click on it", () => {
			for(const isFullscreen of [false, true]) {
				for(const getOutside of [page => page.document.body, page => page.target.querySelector(".cfwq-editor-results"), page => page.target.querySelector(".CodeMirror")]) {
					//-------------------------------------------
					// Click on the overlay
					const opened = openHelp(isFullscreen);
					const { page, editor, help } = opened;
					click(page, help);
					click(page, help.querySelector("hr"));
					assert.equal(isVisible(opened), true);

					//-------------------------------------------
					// Click outside, even if the page stops the event
					page.document.body.addEventListener("click", event => event.stopPropagation(), true);
					click(page, getOutside(page));
					assert.equal(isVisible(opened), false);
					assert.equal(editor.isFullscreen(), isFullscreen);
				}
			}
		});

		//================================================================
		// The results would be behind the overlay, so it is closed by Ctrl+Enter and by
		// the button 'Execute'.
		//================================================================
		it("is closed when the query is executed", async () => {
			//-------------------------------------------
			// With the keyboard
			const byKey = openHelp();
			byKey.codeMirror.getOption("extraKeys")["Ctrl-Enter"]();
			assert.equal(isVisible(byKey), false);

			//-------------------------------------------
			// With the button
			const byButton = openHelp(true);
			byButton.page.target.querySelector(".cfwq-execute").click();
			assert.equal(isVisible(byButton), false);
			await wait();
		});

		//================================================================
		// Opens the manual with the buttons and with the method of the editor. The
		// overlay has to disappear.
		//================================================================
		it("is closed when the manual is opened", () => {
			//-------------------------------------------
			// With the buttons
			for(const isFullscreen of [false, true]) {
				for(const name of ["Manual", "Manual: random"]) {
					const opened = openHelp(isFullscreen);
					findButton(opened.page.target, name).click();
					assert.ok(opened.page.document.querySelector(".cfwq-modal .cfwq-manual") !== null);
					assert.equal(isVisible(opened), false);
				}
			}

			//-------------------------------------------
			// With the method openManual()
			const opened = openHelp();
			opened.editor.openManual("COMMAND", "sort");
			assert.equal(isVisible(opened), false);
		});

		//================================================================
		// As long as the user is selecting a suggestion, the overlay stays open. It
		// disappears after a suggestion was inserted.
		//================================================================
		it("is closed when a suggestion is chosen, stays while another one is selected", () => {
			//-------------------------------------------
			// Open the suggestions
			const opened = open("| sor");
			assert.equal(isVisible(opened), true);

			//-------------------------------------------
			// Press the mouse button on a suggestion
			const hint = getHints(opened.page)[0];
			hint.dispatchEvent(new opened.page.window.MouseEvent("mousedown", { bubbles: true }));
			assert.equal(isVisible(opened), true);

			//-------------------------------------------
			// Release it: the suggestion is chosen
			click(opened.page, hint);
			assert.notEqual(opened.codeMirror.getValue(), "| sor");
			assert.equal(isVisible(opened), false);
		});

		//================================================================
		// Every press of Escape only does one step: the first one closes the suggestions
		// and the overlay, the next one leaves the fullscreen.
		//================================================================
		it("Escape closes it together with the suggestions, and leaves the fullscreen the next time", () => {
			//-------------------------------------------
			// Close suggestions and overlay
			const opened = openHelp(true);
			pressEscape(opened);
			assert.equal(isVisible(opened), false);
			assert.equal(getHints(opened.page).length, 0);
			assert.equal(opened.editor.isFullscreen(), true);

			//-------------------------------------------
			// Close only the overlay, without suggestions
			opened.editor.showSuggestions();
			opened.codeMirror.closeHint();
			assert.equal(isVisible(opened), true);
			pressEscape(opened);
			assert.equal(isVisible(opened), false);
			assert.equal(opened.editor.isFullscreen(), true);

			//-------------------------------------------
			// Leave the fullscreen
			pressEscape(opened);
			assert.equal(opened.editor.isFullscreen(), false);
		});

		//================================================================
		// The overlay can be used again after it was closed. If the editor is removed,
		// the overlay is removed too.
		//================================================================
		it("can be opened again, and leaves nothing behind", () => {
			//-------------------------------------------
			// Close and open again
			const opened = openHelp();
			click(opened.page, opened.page.document.body);
			opened.editor.showSuggestions();
			assert.equal(isVisible(opened), true);

			//-------------------------------------------
			// Remove the editor
			opened.editor.destroy();
			assert.equal(opened.page.document.querySelector(".cfwq-editor-help"), null);
			click(opened.page, opened.page.document.body);
			pressEscape(opened);
			assert.deepEqual(opened.page.errors, []);
		});
	});

	//================================================================
	// Parts of the query are shown in messages of the suggestions. They have to be
	// text, even if they look like HTML.
	//================================================================
	it("the query is never used as HTML", () => {
		//-------------------------------------------
		// Suggestions of the editor
		const { page, help } = open('| "'+EVIL.replaceAll('"', "'")+'"');
		assert.match(help.textContent, /Command has to start with a literal string:<img/);
		assert.equal(page.document.querySelectorAll("img, body script").length, 0);

		//-------------------------------------------
		// Description created by the handler
		const { CFWQueryAutocompleteHandler } = page.CFWQuery.internals;
		const query = '| "<img src=x onerror=alert(1)>"';
		assert.doesNotMatch(new CFWQueryAutocompleteHandler().getAutocompleteData(null, query, query.length).getHTMLDescription(), /<img/);
	});

	//================================================================
	// The names of files come from the website and are shown as suggestions. They
	// have to be text too.
	//================================================================
	it("names from hooks are text", () => {
		const page = createPage();
		page.CFWQuery.setHooks({ listFiles: () => [{ id: 1, name: EVIL }] });
		const editor = page.CFWQuery.createEditor(page.target, { query: "| source csv data=file:" });
		editor.codeMirror.setCursor(0, 1000);
		editor.showSuggestions();
		assert.ok(getHints(page).length > 0);
		assert.match(getHints(page)[0].textContent, /<img src=x/);
		assert.equal(page.document.querySelectorAll("img, body script").length, 0);
	});

	//================================================================
	// Asks for suggestions at every possible position of many queries, also of
	// unfinished ones and of queries with mistakes.
	//================================================================
	it("never throws an error, for every position of the cursor", () => {
		//-------------------------------------------
		// Collect the queries of the Java tests
		const page = createPage([]);
		const { CFWQueryAutocompleteHandler } = page.CFWQuery.internals;
		const { CFWQueryEditor } = page.CFWQuery;
		const directory = new URL("../java/testdata/", import.meta.url);
		const sources = fs.readFileSync(new URL("../java/TestCFWQueryCommands.js", import.meta.url), "utf8");
		const long = [...sources.matchAll(/`([^`]{80,})`|"""([\s\S]{80,}?)"""/g)].map(match => match[1] ?? match[2]).filter(text => text.includes("source")).slice(0, 12);
		assert.ok(long.length >= 5, "queries of the tests have been found in "+directory);

		//-------------------------------------------
		// Add unfinished queries and queries with mistakes
		const queries = [...long, "", " ", "|", ";", "||", ";;|", "| ;", "'", '"', "`", "| source json data='[{", "| source json data=\"unfinished", "| filter f:", "| filter f:abs", "| filter abs("
						, "file:", "| source csv data=file:", "| source csv data=file:abc", "creds:", "| source web creds:", "| source web creds:abc", "| source unknown ", "| unknowncommand x", "| 'x'", "| 42", "| (", "| [", "# comment", "/* open"];

		//-------------------------------------------
		// Get the suggestions for every position
		let count = 0;
		for(const query of queries) {
			for(let position = 0; position <= query.length; position++) {
				const { items } = CFWQueryEditor.getSuggestions(query, position);
				count++;
				// without hooks there are no files and credentials to choose
				if(/(file|creds):\w*$/.test(query.substring(0, position))) { assert.deepEqual([...items], [], query); }
				for(const item of items) {
					const { from, to, text } = CFWQueryEditor.getReplacement(query, position, item);
					assert.ok(from >= 0 && from <= to && to === position && typeof text === "string");
				}
			}
		}
		assert.ok(count > 1000);
		assert.ok(new CFWQueryAutocompleteHandler() !== null);
	});
});

/*****************************************************************************************************
 * The colors of the query in the editor and in the manual. The helper returns the type and the text
 * of every colored part.
 *****************************************************************************************************/
describe("highlighting", () => {

	const highlight = query => {
		const page = createPage(["CodeMirror"]);
		const element = page.document.createElement("code");
		page.CFWQuery.CFWQueryEditor.highlight(element, query);
		assert.equal(element.textContent, query);
		return [...element.querySelectorAll("span")].map(span => span.className.substring(3)+":"+span.textContent);
	};

	//================================================================
	// Every part of a query gets its own type, also placeholders like $p$ inside of
	// a text.
	//================================================================
	it("commands, sources, functions, strings, numbers and parameters", () => {
		assert.deepEqual(highlight("| source random records=10 # text | x\n| filter abs(A) >= -1.5 AND B == null"), [
			  "builtin:|", "builtin:source", "builtin:random", "variable:records", "operator:=", "number:10", "comment:# text | x"
			, "keyword:|", "keyword:filter", "def:abs", "variable:A", "operator:>", "operator:=", "number:-1.5", "keyword:AND","variable:B", "operator:=", "operator:=", "atom:null"]);
		assert.deepEqual(highlight("source x | set A=\"it's $p$ \\\" `\" B='x' C=`y` D=$p$"), [
			  "builtin:source", "builtin:x", "keyword:|", "keyword:set", "variable:A", "operator:=", "string:\"it's ", "variable-2:$p$", "string: \\\" `\"", "variable:B", "operator:=", "string:'x'"
			, "variable:C", "operator:=", "string:`y`", "variable:D", "operator:=", "variable-2:$p$"]);
	});

	//================================================================
	// The highlighting works line by line. It has to remember if a comment or a text
	// was not finished in the line before.
	//================================================================
	it("comments and strings with multiple lines", () => {
		assert.deepEqual(highlight("| off sort A\nB | top 5"), ["comment:|", "comment:off", "comment: sort A", "comment:B ", "keyword:|", "keyword:top", "number:5"]);
		assert.deepEqual(highlight("/* a\nb */ source x"), ["comment:/*", "comment: a", "comment:b */", "builtin:source", "builtin:x"]);
		assert.deepEqual(highlight("| set A='1\n2'; source y").slice(-5), ["string:'1", "string:2'", "operator:;", "builtin:source", "builtin:y"]);
	});

	//================================================================
	// The editor and the queries in the manual have the same style, without loading
	// any other file.
	//================================================================
	it("the style 'Dark Armament' is loaded, for the editor and for the queries in the manual", () => {
		//-------------------------------------------
		// Create Editor
		const { page, codeMirror } = create({ query: "| source empty | top 5" });
		const getColor = (element, property = "color") => page.window.getComputedStyle(element)[property];
		assert.match(page.document.querySelector("head style").textContent, /\.cm-s-darkarmament /);

		//-------------------------------------------
		// Check the editor
		const editor = codeMirror.getWrapperElement();
		assert.ok(editor.classList.contains("cm-s-darkarmament"));
		assert.ok(editor.classList.contains("cm-s-cfwq"), "is needed for the list of suggestions");
		assert.equal(getColor(editor, "backgroundColor"), "rgb(13, 17, 23)");

		//-------------------------------------------
		// Check the query in the manual
		page.target.append(page.CFWQuery.CFWQueryManual.createPage("COMMAND", "top")[0]);
		const example = page.target.querySelector(".cfwq-manual-page pre.cm-s-darkarmament");
		assert.equal(getColor(example, "backgroundColor"), "rgb(13, 17, 23)");

		//-------------------------------------------
		// Check the color of a command
		for(const element of [editor, example]) {
			assert.equal(getColor(element.querySelector(".cm-keyword")), "rgb(204, 23, 177)");
		}
		assert.deepEqual(page.errors, []);
	});
});

/*****************************************************************************************************
 * The manual with its list, search, pages, links and buttons to try an example. It can be shown in
 * the page or in a window.
 *****************************************************************************************************/
describe("manual", () => {

	//================================================================
	// Compares the pages with the registered components, and looks into each one: it
	// needs content, and must not contain scripts or values that were not replaced.
	//================================================================
	it("has a page for every source, command and function, without anything that could be executed", () => {
		//-------------------------------------------
		// Every component has exactly one page, aliases have their own
		const page = createPage();
		const { CFWQueryRegistry } = page.CFWQuery.internals;
		const { CFWQueryManual } = page.CFWQuery;
		const pages = [...CFWQueryManual.getPages()];
		const components = { SOURCE: CFWQueryRegistry.getSourceList(), COMMAND: CFWQueryRegistry.getCommandList(), FUNCTION: CFWQueryRegistry.getFunctionList() };
		for(const [type, list] of Object.entries(components)) {
			assert.ok(list.size() > 0, type);
			assert.deepEqual(pages.filter(entry => entry.type === type).map(({ name }) => name), [...list.keySet()], type);
		}

		//-------------------------------------------
		// Check the content of every page
		for(const { type, name } of pages) {
			const element = CFWQueryManual.createPage(type, name)[0];
			assert.equal(element.querySelectorAll("script, img, iframe, [onclick], [style]").length, 0, name);
			assert.doesNotMatch(element.textContent, /\[object Object\]/, name);
			// some pages explain undefined values, but no element consists of nothing else
			assert.ok([...element.querySelectorAll("*")].every(child => !/^\W*undefined\W*$/.test(child.textContent)), name);
			const isAlias = element.textContent.includes("This is an alias for the command");
			assert.ok(isAlias || element.textContent.trim().length > 100, "page of "+name+" is almost empty");
		}
	});

	//================================================================
	// A click on 'Try it' hands over the query of the example to the website.
	//================================================================
	it("list and examples", () => {
		const page = createPage();
		const queries = [];
		page.CFWQuery.renderManual(page.target, { onTry: query => queries.push(query) });
		[...page.target.querySelectorAll("nav button")].find(button => button.textContent === "sort").click();
		page.target.querySelector(".cfwq-try").click();
		assert.match(queries[0], /source random/);
	});

	/*****************************************************************************************************
	 * The two fields above the list: 'Search Manual' searches in the content of the pages and shows
	 * results, 'Filter Menu' only looks at the titles in the list.
	 *****************************************************************************************************/
	describe("search and filter", () => {

		/** Shows the manual, and returns functions to use the fields. */
		function open() {
			const page = createPage();
			page.CFWQuery.renderManual(page.target);
			const getTexts = selector => [...page.target.querySelectorAll(selector)].map(element => element.textContent);
			const getInput = name => page.$(page.target).find("input[aria-label='"+name+"']");
			return {
				  page, getTexts, getInput
				, search: text => getInput("Search Manual").val(text).trigger("input").trigger(page.$.Event("keydown", { key: "Enter" }))
				, filter: text => getInput("Filter Menu").val(text).trigger("input")
				, getVisible: () => [...page.target.querySelectorAll("nav button")].filter(button => button.style.display !== "none" && button.parentElement.style.display !== "none").map(button => button.textContent)
				, getTitle: () => page.target.querySelector(".cfwq-manual-content h1").textContent
				, getResults: () => getTexts(".cfwq-manual-result h3 a")
			};
		}

		//================================================================
		// The fields have the same names and the same order as in the Java project.
		//================================================================
		it("there is a field for the search and one for the filter", () => {
			const { page } = open();
			assert.deepEqual([...page.target.querySelectorAll(".cfwq-manual-list input")].map(input => input.placeholder), ["Search Manual...", "Filter Menu..."]);
		});

		//================================================================
		// The search starts with Enter. It finds words in the content, shows the text
		// around them, and does not change the list.
		//================================================================
		it("Search Manual: shows the pages that contain the words", () => {
			//-------------------------------------------
			// Nothing happens before Enter
			const { page, search, getInput, getVisible, getTitle, getTexts, getResults } = open();
			const [allPages, firstTitle] = [getVisible(), getTitle()];
			getInput("Search Manual").val("tiramisu").trigger("input");
			assert.equal(getTitle(), firstTitle);

			//-------------------------------------------
			// Results
			search("bollinger");
			const results = getResults();
			assert.equal(getTitle(), "Search: "+results.length+((results.length === 1) ? " Result" : " Results"));
			assert.equal(results[0], "bollbands");
			assert.match(getTexts(".cfwq-manual-result")[0], /Path: Commands >> bollbands/);
			assert.ok(getTexts(".cfwq-manual-result mark").length >= results.length);
			assert.ok(getTexts(".cfwq-manual-result mark").every(text => /^bollinger/i.test(text)));
			assert.deepEqual(getVisible(), allPages);
			assert.equal(page.target.querySelector("nav button[aria-current]"), null);
		});

		//================================================================
		// A click on the title of a result opens the page and selects it in the list.
		//================================================================
		it("Search Manual: the title of a result opens the page", () => {
			const { page, search, getTitle, getResults } = open();
			search("bollinger");
			page.target.querySelector(".cfwq-manual-result h3 a").click();
			assert.equal(getTitle(), "Command: bollbands");
			assert.deepEqual(getResults(), []);
			assert.equal(page.target.querySelector("nav button[aria-current]").textContent, "bollbands");
			assert.deepEqual(page.errors, []);
		});

		//================================================================
		// The best result is the first one: the page about the word, or the page that
		// contains the most of multiple words. Upper and lower case does not matter.
		//================================================================
		it("Search Manual: order, multiple words and upper case", () => {
			const { search, getResults } = open();
			for(const [text, title] of [["sort", "sort"], ["SORT", "sort"], ["timeformat()", "timeformat()"], ["crates", "crates"], ["source web", "web"]]) {
				search(text);
				assert.equal(getResults()[0], title, text);
			}
			// every page that contains one of the words
			search("bollinger");
			const bollinger = getResults();
			search("unknownword bollinger");
			assert.deepEqual(getResults(), bollinger);
		});

		//================================================================
		// Without a word that can be found, the number of results is zero. An empty
		// search does nothing, and dangerous texts stay text.
		//================================================================
		it("Search Manual: nothing found, empty and dangerous texts", () => {
			const { page, search, getTitle, getResults } = open();
			for(const text of ["unknownword", "==", "[.*"]) {
				search(text);
				assert.equal(getTitle(), "Search: 0 Results", text);
			}
			search("  ");
			assert.equal(getTitle(), "Search: 0 Results");
			search(EVIL);
			assert.ok(getResults().length > 0);
			assert.equal(page.target.querySelectorAll(".cfwq-manual-content img, .cfwq-manual-content script").length, 0);
			assert.deepEqual(page.errors, []);
		});

		//================================================================
		// The filter finds a part of the title in upper and lower case, and a star stands
		// for any text. The shown page stays the same.
		//================================================================
		it("Filter Menu: filters the titles and ignores the case", () => {
			//-------------------------------------------
			// Part of the title
			const { page, filter, getVisible, getTitle } = open();
			const [allPages, firstTitle] = [getVisible(), getTitle()];
			for(const text of ["movavg", "MOVAVG", " MovAvg "]) {
				filter(text);
				assert.deepEqual(getVisible(), ["movavg"], text);
			}
			filter("TIME");
			assert.ok(getVisible().length > 5);
			assert.deepEqual(getVisible(), allPages.filter(title => title.toLowerCase().includes("time")));

			//-------------------------------------------
			// The content is not searched
			filter("bollinger");
			assert.deepEqual(getVisible(), []);

			//-------------------------------------------
			// Star and special characters
			filter("mov*g");
			assert.deepEqual(getVisible(), allPages.filter(title => /mov.*g/i.test(title)));
			filter("now()");
			assert.deepEqual(getVisible(), ["now()"]);
			filter("[");
			assert.deepEqual(getVisible(), []);

			//-------------------------------------------
			// Everything is visible again
			filter("");
			assert.deepEqual(getVisible(), allPages);
			assert.equal(getTitle(), firstTitle);
			assert.deepEqual(page.errors, []);
		});
	});

	//================================================================
	// Looks for examples without the button 'Try it'. Only the listed ones may be
	// without it, because they are not a complete query.
	//================================================================
	it("every example with a query has a button 'Try it'", () => {
		//-------------------------------------------
		// Collect the examples of all pages
		const page = createPage();
		const { CFWQueryManual } = page.CFWQuery;
		const without = [];
		const tried = [];
		for(const { type, name } of CFWQueryManual.getPages()) {
			const element = CFWQueryManual.createPage(type, name, query => tried.push(query))[0];
			for(const code of element.querySelectorAll("pre code.language-cfwquery")) {
				//-------------------------------------------
				// Click on the button if there is one
				const button = code.parentElement.nextElementSibling;
				if(button?.classList.contains("cfwq-try")) { button.click(); assert.equal(tried.at(-1), code.textContent.trim()); }
				else if(!code.classList.contains("syntax")) { without.push(name+": "+code.textContent.trim().split(/\r?\n/)[0].substring(0, 30)); }
			}

			//-------------------------------------------
			// Examples have to be marked as queries to get a button
			for(const code of element.querySelectorAll("pre code:not(.language-cfwquery)")) { assert.doesNotMatch(code.textContent, /^\s*(#.*\s+)*\|?\s*(source|record)\b/, name); }
		}

		//-------------------------------------------
		// Only data, results and parts of queries have no button
		assert.deepEqual(without.sort(), [
			  "100_query_cheatsheet.html: # Strings"
			, "arraylookup: \"FIRSTNAME\",\"LASTNAME\",\"LOCATI"
			, "credentials: function credentials(): For se"
			, "filecsv: \"FIRSTNAME\",\"LASTNAME\",\"LOCATI"
			, "filejson: {", "filejson: {"
			, "formatfield: # Just the name, will use the "
			, "formatfield: #no examples available yet, as"
			, "objectlookup: {", "objectlookup: {"
			, "score: # name: is the name of the sco"
			, "score: foreach(scoreRule) {"
			, "web: {"
		]);
	});

	const getTitles = element => [...element.querySelectorAll("nav button")].map(button => button.textContent);
	/** The list has to contain every page of the manual, no matter how many there are. */
	const assertHasAllPages = (page, element) => assert.deepEqual(getTitles(element), [...page.CFWQuery.CFWQueryManual.getPages()].map(({ title }) => title));
	const getCurrent = element => element.querySelector("nav button[aria-current]")?.textContent;

	//================================================================
	// The manual can be used without an editor. The container can be a selector, an
	// element or a jQuery object.
	//================================================================
	it("renderManual() only needs jQuery and accepts a selector, an element and a jQuery object", () => {
		//-------------------------------------------
		// Only with jQuery
		const page = createPage(["jQuery"]);
		for(const container of ["#target", page.target, page.$("#target")]) {
			page.target.textContent = "old content";
			page.CFWQuery.renderManual(container);
			assert.equal(page.target.querySelectorAll(".cfwq-manual").length, 1);
			assert.doesNotMatch(page.target.textContent, /old content/);
			assertHasAllPages(page, page.target);
			assert.ok(page.target.querySelector("input[type=search]") !== null);
			assert.ok(page.target.querySelector(".cfwq-manual-content h1").textContent.length > 0);
			assert.equal(findButton(page.target, "Try it"), undefined);
		}
		assert.throws(() => page.CFWQuery.renderManual("#unknown"), /does not exist/);
		assert.deepEqual(page.errors, []);

		//-------------------------------------------
		// Without any library: message
		const empty = createPage([]);
		assert.throws(() => empty.CFWQuery.renderManual("#target"), /The manual needs the library jQuery 3/);
		assert.match(empty.target.textContent, /The manual needs the library jQuery 3/);
		assert.throws(() => empty.CFWQuery.openManual(), /The manual needs the library jQuery 3/);
	});

	//================================================================
	// The options type and name define the first page, upper and lower case do not
	// matter. For unknown pages, there is a message instead.
	//================================================================
	it("page to start with", () => {
		//-------------------------------------------
		// Pages that exist
		const page = createPage(["jQuery"]);
		for(const [type, name, title, current] of [["COMMAND", "sort", /^Command: sort$/, "sort"], ["function", "ABS", /^Function: abs\(\)$/, "abs()"], ["SOURCE", "web", /^Source: web$/, "web"]
								, ["GENERAL", "900_query_api", /^JavaScript API$/, "JavaScript API"], ["GENERAL", "900_query_api.html", /^JavaScript API$/, "JavaScript API"]]) {
			page.CFWQuery.renderManual("#target", { type, name });
			assert.match(page.target.querySelector(".cfwq-manual-content h1").textContent, title);
			assert.equal(getCurrent(page.target), current);
		}

		//-------------------------------------------
		// Page that does not exist
		page.CFWQuery.renderManual("#target", { type: "COMMAND", name: EVIL });
		assert.match(page.target.querySelector(".cfwq-manual-content").textContent, /no manual page for '<img/);
		assert.equal(page.document.querySelectorAll("img").length, 0);
		// the list is still there
		assertHasAllPages(page, page.target);
	});

	//================================================================
	// Executes the code of the chapter "Add the Manual" in the README, like a
	// website would do it.
	//================================================================
	it("the examples in README.md work", () => {
		//-------------------------------------------
		// Read the code from the README
		const readme = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
		const chapter = /### 5\. Add the Manual[\s\S]*?(?=\n### 6)/.exec(readme)[0];
		const [html, button, script] = [...chapter.matchAll(/```(?:html|js)\r?\n([\s\S]*?)```/g)].map(match => match[1]);
		const libraries = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
		assert.deepEqual(libraries, ["https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js", addVersion("cfwquery-core.js"), addVersion("cfwquery-manual.js")]);

		//-------------------------------------------
		// Show the manual in the page
		const page = createPage(["jQuery"]);
		page.document.body.innerHTML = html.replace(/<script[\s\S]*<\/script>/, "")+button;
		page.window.eval(/<script>([\s\S]*?)<\/script>/.exec(html)[1]);
		const manual = page.document.getElementById("manual");
		assertHasAllPages(page, manual);

		//-------------------------------------------
		// Open the manual in a window
		page.window.eval(page.document.querySelector("body > button").getAttribute("onclick"));
		assert.deepEqual(getTitles(page.document.querySelector(".cfwq-modal")), getTitles(manual));

		//-------------------------------------------
		// Manual that is connected with an editor
		const calls = [];
		page.window.editor = { setQuery: query => calls.push(query), execute: () => calls.push("execute") };
		page.window.eval(script);
		assert.equal(manual.querySelector("h1").textContent, "Command: sort");
		findButton(manual, "Try it").click();
		assert.match(calls[0], /source/);
		assert.equal(calls[1], "execute");
	});

	//================================================================
	// The window has to contain the same manual as the page, with everything that
	// works there.
	//================================================================
	it("the button of the editor opens the whole manual: list, search and pages", async () => {
		//-------------------------------------------
		// Open the manual
		const { page, editor } = create({ query: "| source empty" });
		findButton(page.target, "Manual").click();
		assert.equal(page.document.querySelectorAll(".cfwq-modal").length, 1);
		const modal = page.document.querySelector(".cfwq-modal");

		//-------------------------------------------
		// Same content as in the page
		const other = page.document.body.appendChild(page.document.createElement("div"));
		page.CFWQuery.renderManual(other, { onTry: () => {} });
		assert.equal(modal.querySelector(".cfwq-manual").innerHTML, other.querySelector(".cfwq-manual").innerHTML);

		//-------------------------------------------
		// Filter and Pages
		page.$(modal).find("input[aria-label='Filter Menu']").val("movavg").trigger("input");
		const visible = [...modal.querySelectorAll("nav button")].filter(button => button.style.display !== "none").map(button => button.textContent);
		assert.deepEqual(visible, ["movavg"]);
		findButton(modal, "sort").click();
		assert.equal(modal.querySelector("h1").textContent, "Command: sort");
		assert.equal(getCurrent(modal), "sort");

		//-------------------------------------------
		// Try an Example
		findButton(modal, "Try it").click();
		assert.equal(page.document.querySelector(".cfwq-modal"), null);
		assert.match(editor.getQuery(), /\| sort/);
		await wait();
		assert.ok(page.target.querySelector(".cfwq-editor-results").textContent.length > 0);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// A link inside of a page must not open a second window. The window is closed by
	// the returned function or with Escape.
	//================================================================
	it("the window stays open when a link to another page is used, and can be closed", () => {
		//-------------------------------------------
		// Open the window
		const page = createPage(["jQuery"]);
		const close = page.CFWQuery.openManual({ type: "GENERAL", name: "300_query_time" });
		const modal = page.document.querySelector(".cfwq-modal");

		//-------------------------------------------
		// Click on a link
		modal.querySelector(".cfwq-manual-content a[data-manual-type=FUNCTION]").click();
		assert.equal(page.document.querySelectorAll(".cfwq-modal").length, 1);
		assert.ok(modal.isConnected);
		assert.match(modal.querySelector("h1").textContent, /^Function: /);
		assert.match(getCurrent(modal), /\(\)$/);

		//-------------------------------------------
		// Close with the returned function
		close();
		assert.equal(page.document.querySelector(".cfwq-modal"), null);

		//-------------------------------------------
		// Close with Escape
		page.CFWQuery.openManual();
		page.document.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		assert.equal(page.document.querySelector(".cfwq-modal"), null);
	});

	//================================================================
	// Collects the links of all pages, clicks on each of them and checks the page
	// that is opened.
	//================================================================
	it("links between the pages open a page that exists", () => {
		const page = createPage();
		const { CFWQueryManual } = page.CFWQuery;
		let count = 0;
		for(const { type, name } of [...CFWQueryManual.getPages()]) {
			for(const link of CFWQueryManual.createPage(type, name)[0].querySelectorAll("a[data-manual-type]")) {
				//-------------------------------------------
				// Check that the page of the link exists
				count++;
				assert.ok(CFWQueryManual.getPageHTML(link.dataset.manualType, link.dataset.manualName) !== null, link.outerHTML);

				//-------------------------------------------
				// Click on the link
				page.target.textContent = "";
				page.CFWQuery.renderManual(page.target);
				const content = page.target.querySelector(".cfwq-manual-content");
				const other = page.window.document.createElement("a");
				Object.assign(other.dataset, { ...link.dataset });
				content.querySelector(".cfwq-manual-page").append(other);
				other.click();

				//-------------------------------------------
				// Check the opened page
				assert.equal(page.target.querySelectorAll("nav button[aria-current]").length, 1);
				assert.equal(content.querySelector("h1").textContent, CFWQueryManual.createPage(link.dataset.manualType, link.dataset.manualName).find("h1").first().text());
			}
		}
		assert.ok(count > 0, "there are no links");
	});

	//================================================================
	// The list contains the aliases of the commands too. Their page only explains that
	// it is an alias, and has a link to the page of the command.
	//================================================================
	it("aliases of commands are in the list, their pages link to the command", () => {
		//-------------------------------------------
		// Collect the aliases
		const page = createPage();
		page.CFWQuery.renderManual(page.target);
		const { CFWQueryRegistry, CFWInternalQuery } = page.CFWQuery.internals;
		const getTitle = () => page.target.querySelector(".cfwq-manual-content h1").textContent;
		const aliases = new Map();
		for(const name of [...CFWQueryRegistry.getCommandList().keySet()]) {
			const [mainName, ...others] = [...CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), name).uniqueNameAndAliases()];
			for(const alias of others) { aliases.set(alias.toLowerCase(), mainName); }
		}
		assert.equal(aliases.get("src"), "source");

		//-------------------------------------------
		// Every alias is once in the list, in alphabetical order with the commands
		const commands = [...page.target.querySelectorAll("nav > div")].find(group => group.querySelector("h4").textContent === "Commands");
		const titles = [...commands.querySelectorAll("button")].map(button => button.textContent);
		assert.deepEqual(titles, [...titles].sort());
		assert.equal(new Set(titles).size, titles.length);

		for(const [alias, mainName] of aliases) {
			//-------------------------------------------
			// Open the page of the alias
			assert.ok(titles.includes(alias), alias);
			findButton(commands, alias).click();
			assert.equal(getTitle(), "Command: "+alias);
			assert.equal(getCurrent(page.target), alias);
			assert.equal(page.target.querySelector(".cfwq-manual-page p").textContent, "This is an alias for the command "+mainName+".");

			//-------------------------------------------
			// The link opens the page of the command
			page.target.querySelector(".cfwq-manual-page p a").click();
			assert.equal(getTitle(), "Command: "+mainName);
			assert.equal(getCurrent(page.target), mainName.toLowerCase());
			assert.match(page.target.querySelector(".cfwq-manual-page").textContent, /Aliases:.*Syntax.*Usage/s);
		}
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Some commands have a second name. A link with this name has to open the page
	// of the command.
	//================================================================
	it("links to an alias open the page of the command", () => {
		//-------------------------------------------
		// Show the manual
		const page = createPage();
		page.CFWQuery.renderManual(page.target);
		const { CFWQueryRegistry, CFWInternalQuery } = page.CFWQuery.internals;
		let count = 0;
		for(const alias of [...CFWQueryRegistry.getCommandList().keySet()]) {
			//-------------------------------------------
			// Find the commands with a second name
			const mainName = CFWQueryRegistry.createCommandInstance(new CFWInternalQuery(), alias).getUniqueName();
			if(mainName.toLowerCase() === alias) { continue; }
			count++;

			//-------------------------------------------
			// Click on a link with the second name
			const link = page.window.document.createElement("a");
			Object.assign(link.dataset, { manualType: "COMMAND", manualName: alias });
			page.target.querySelector(".cfwq-manual-page").append(link);
			link.click();
			assert.equal(page.target.querySelector(".cfwq-manual-content h1").textContent, "Command: "+mainName);
			assert.equal(page.target.querySelector("nav button[aria-current]").textContent, mainName.toLowerCase());
		}
		assert.ok(count > 0);
	});

	//================================================================
	// Executes every example of the manual, because a user will do the same with the
	// button 'Try it'.
	//================================================================
	it("all examples can be executed without an error", () => {
		//-------------------------------------------
		// Prepare Pages
		const page = createPage([]);
		const { CFWQueryManual } = createPage().CFWQuery;
		// these need something that only a website can provide. The examples of message create errors on purpose
		const NEEDS_WEBSITE = /source +web|\b(file(CSV|Json|Excel|String)|credentials|userdata|sourceWebResponse)\(|\| *stored\b/i;
		const problems = [];
		let count = 0;
		for(const { type, name } of [...CFWQueryManual.getPages()]) {
			for(const code of CFWQueryManual.createPage(type, name)[0].querySelectorAll("code.language-cfwquery")) {
				// the description of the syntax is not an example
				if(code.parentElement.previousElementSibling?.textContent === "Syntax") { continue; }

				//-------------------------------------------
				// Execute the example
				const query = code.textContent.trim();
				if(!CFWQueryManual.isQuery(query) || NEEDS_WEBSITE.test(query)) { continue; }
				count++;
				const result = new page.CFWQuery(query).execute();
				const errors = result.messages.filter(({ type: messageType, message }) => messageType === "ERROR" && !/\| message|\bmessage\(/.test(query));
				if(!result.success || errors.length > 0) { problems.push(type+" "+name+": "+errors.map(({ message }) => message).join(" / ")+"\n"+query); }
			}
		}

		//-------------------------------------------
		// Check that there was no problem
		assert.ok(count > 0, "there are no examples");
		assert.deepEqual(problems, []);
	});

	//================================================================
	// A page that does not exist shows a message with the name as text.
	//================================================================
	it("unknown pages", () => {
		const page = createPage();
		assert.match(page.CFWQuery.CFWQueryManual.createPage("COMMAND", EVIL)[0].textContent, /no manual page for '<img/);
	});

	/*****************************************************************************************************
	 * The links to single pages of the manual: ?cfwqueryPage=command|sort
	 *****************************************************************************************************/
	describe("links", () => {

		const ADDRESS = "https://example.test/page";
		const WEBSITE = "https://xresch.github.io/CFWQL-JS/";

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
		describe("address of the browser", () => {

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
		describe("opening a link", () => {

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
		describe("manual is not visible anymore", () => {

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
		describe("without cfwquery-manual.js", () => {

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
	});
});

/*****************************************************************************************************
 * The files in the folder dist: what is in each of them, and what happens if one of them is used
 * without the others.
 *****************************************************************************************************/
describe("files", () => {

	//================================================================
	// Without the file of the manual, the editor still has its descriptions. Its
	// buttons open the same page on the website of the project.
	//================================================================
	it("without cfwquery-manual.js: suggestions have descriptions, the buttons open the website in a new tab", async () => {
		//-------------------------------------------
		// Page without the file, that remembers opened websites
		const page = createPage(ALL_LIBRARIES, { files: ["cfwquery-core.js"] });
		const opened = [];
		page.window.open = (...parameters) => { opened.push(parameters); return null; };
		const website = ["https://xresch.github.io/CFWQL-JS/", "_blank", "noopener"];

		//-------------------------------------------
		// Button in the menu
		const editor = page.CFWQuery.createEditor(page.target, { query: "| sor" });
		findButton(page.target, "Manual").click();
		assert.deepEqual(opened, [website]);
		assert.equal(page.document.querySelector(".cfwq-modal"), null);

		//-------------------------------------------
		// Button in the description
		editor.codeMirror.setCursor(0, 5);
		editor.codeMirror.getOption("extraKeys")["Ctrl-Space"]();
		await wait();
		const help = page.target.querySelector(".cfwq-editor-help");
		assert.match(help.textContent, /Sorts the values based on the specified fields/);
		findButton(help, "Manual: sort").click();
		assert.deepEqual(opened, [website, [website[0]+"?cfwqueryPage=command|sort", ...website.slice(1)]]);

		//-------------------------------------------
		// Methods of CFWQuery
		page.CFWQuery.openManual()();
		assert.equal(opened.length, 3);
		assert.throws(() => page.CFWQuery.renderManual("#target"), /needs the file cfwquery-manual\.js/);
		assert.match(page.target.textContent, /needs the file cfwquery-manual\.js/);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// The pages of the manual make a file much bigger. They may only be in the file
	// for the manual and in the bundle.
	//================================================================
	it("cfwquery-core.js does not contain the pages of the manual", () => {
		const read = name => fs.readFileSync(new URL("../../dist/"+addVersion(name), import.meta.url), "utf8");
		const [, title] = /<h1>([^<]+)<\/h1>/.exec(fs.readFileSync(new URL("../../docs/general/900_query_api.html", import.meta.url), "utf8"));
		for(const name of ["cfwquery-core.js", "cfwquery-core.min.js"]) { assert.equal(read(name).includes("<h1>"+title), false, name); }
		for(const name of ["cfwquery-manual.js", "cfwquery-manual.min.js", "cfwquery-bundle.js", "cfwquery-bundle.min.js"]) { assert.ok(read(name).includes("<h1>"+title), name); }
	});

	//================================================================
	// Loading the file of the manual alone throws an exception that explains the
	// right order.
	//================================================================
	it("cfwquery-manual.js needs cfwquery-core.js", () => {
		assert.throws(() => createPage(["jQuery"], { files: ["cfwquery-manual.js"] }), /Load the file cfwquery-core\.js before cfwquery-manual\.js/);
	});

	//================================================================
	// The developer tools use the map to show the source code. The names of the
	// classes are part of messages, and must not be shortened.
	//================================================================
	it("the minified files have a map of the source code, and keep the names of classes", () => {
		const read = name => fs.readFileSync(new URL("../../dist/"+addVersion(name), import.meta.url), "utf8");
		for(const [name, source] of [["core", "src/index.js"], ["manual", "src/manual/index.js"], ["bundle", "src/bundle.js"]]) {
			const file = "cfwquery-"+name+".min.js";
			assert.ok(read(file).trimEnd().endsWith("//# sourceMappingURL="+addVersion(file)+".map"), file);
			assert.ok(read(file).length < read("cfwquery-"+name+".js").length, file);
			const map = JSON.parse(read(file+".map"));
			assert.ok(map.sources.includes("../"+source), file);
			assert.equal(map.sourcesContent.length, map.sources.length);
		}
		assert.ok(read("cfwquery.min.css").length < read("cfwquery.css").length);

		const { CFWQuery } = createPage([], { files: ["cfwquery-core.min.js", "cfwquery-manual.min.js"] });
		assert.equal(CFWQuery.internals.CFWQueryRegistry.getCommandList().get("sort").name, "CFWQueryCommandSort");
	});

	//================================================================
	// The bundle contains all libraries. It must not replace or add global
	// variables, because the website may use other versions.
	//================================================================
	for(const file of ["cfwquery-bundle.js", "cfwquery-bundle.min.js"]) {
		it(file+" needs no other file, and does not change the libraries of the website", async () => {
			//-------------------------------------------
			// Load the bundle in a website with its own jQuery
			const page = createPage([], { files: [file], beforeLoad: window => {
				window.jQuery = "of the website";
				window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
			} });
			for(const name of ["$", "moment", "Chart", "CodeMirror"]) { assert.equal(page.window[name], undefined, name); }
			assert.equal(page.window.jQuery, "of the website");

			//-------------------------------------------
			// Create a chart
			const editor = page.CFWQuery.createEditor(page.target, { query: "| source random type=series records=20 | chart by=ITEM x=TIME y=COUNT" });
			await editor.execute();
			assert.equal(page.target.querySelectorAll(".cfwq-editor-results canvas").length, 1);
			assert.equal(page.target.querySelectorAll(".cfwq-message").length, 0);

			//-------------------------------------------
			// Check the styles of CFWQuery and CodeMirror
			assert.equal(page.window.getComputedStyle(editor.codeMirror.getWrapperElement()).backgroundColor, "rgb(13, 17, 23)");
			assert.equal(page.window.getComputedStyle(editor.codeMirror.getWrapperElement()).position, "relative");

			//-------------------------------------------
			// Open the manual
			findButton(page.target, "Manual").click();
			assert.equal(page.document.querySelectorAll(".cfwq-modal nav button").length, page.CFWQuery.CFWQueryManual.getPages().length);
			assert.deepEqual(page.errors, []);
		});
	}
});
