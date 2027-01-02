/**************************************************************************************************************
 * Tests for execute(target) and render(target, result), with the built file in a simulated page.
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
import { createPage, createResult, EVIL } from "../support/page.js";

const RENDERERS = ["table", "panels", "properties", "cards", "tiles", "tileandbar", "statustiles", "statuslist"
			, "statusbar", "statusbarreverse", "statusmap", "title", "csv", "json", "xml", "texttable"];

const RECORDS = [
	  { NAME: "Aurora", VALUE: 1234.5, OK: true, NOTHING: null, LIST: [1, 2], COLOR: "cfw-green" }
	, { NAME: "Hera", VALUE: -8, OK: false, NOTHING: null, LIST: { a: "b" }, COLOR: "cfw-red" }
];

/** Nothing of the data has become an element. */
function assertHarmless(page, element = page.document.body) {
	assert.equal(element.querySelectorAll("img, script, iframe").length, 0, "data was used as HTML");
	assert.equal(page.window.isHacked, undefined);
	for(const link of element.querySelectorAll("a[href]")) { assert.match(link.getAttribute("href"), /^(https?|mailto|tel|ftp):|^[^:]*$/); }
}

/*****************************************************************************************************
 * Showing a result in an element of the page: the target, messages, missing libraries and multiple
 * results for the same target.
 *****************************************************************************************************/
describe("render: target", () => {

	//================================================================
	// All types of targets show the same result. The previous content of the target
	// is removed.
	//================================================================
	it("accepts a DOM element, a jQuery object and a selector", () => {
		const page = createPage();
		const result = createResult(RECORDS);
		for(const target of [page.target, page.$("#target"), "#target"]) {
			page.target.textContent = "previous content";
			page.CFWQuery.render(target, result);
			assert.equal(page.target.querySelectorAll("tbody tr").length, 2);
			assert.doesNotMatch(page.target.textContent, /previous content/);
		}
	});

	//================================================================
	// If the website gives the target a height, long results get a scrollbar. If the
	// target grows with its content, the results must not be limited.
	//================================================================
	it("only a fixed height of the target limits the results, not a minimal height", () => {
		//-------------------------------------------
		// Calculate the height like a browser, jsdom has no layout
		const render = getHeight => {
			const page = createPage();
			Object.defineProperty(page.target, "clientHeight", {
				get: () => getHeight([...page.target.children].reduce((sum, child) => sum + (parseFloat(child.style.height) || 0), 0))
			});
			// the second result replaces the first one
			for(let i = 0; i < 2; i++) {
				page.CFWQuery.render(page.target, createResult(RECORDS));
				assert.deepEqual([...page.target.children].map(element => element.classList.contains("cfwq-results")), [true], "nothing else is left in the target");
			}
			return page.target.firstElementChild.classList.contains("cfwq-has-height");
		};

		//-------------------------------------------
		// Check different styles of the target
		assert.equal(render(() => 500), true, "height: 500px");
		assert.equal(render(content => content), false, "no height");
		assert.equal(render(content => Math.max(80, content)), false, "min-height: 80px");
		assert.equal(render(content => Math.max(500, content)), false, "min-height: 500px");
		assert.equal(render(content => Math.min(400, Math.max(80, content))), false, "min-height: 80px, max-height: 400px");
		assert.equal(render(() => 30), false, "too small");
	});

	//================================================================
	// Mistakes in the target are reported with an exception, for render() as well as
	// for execute().
	//================================================================
	it("throws a clear error if the target does not exist, before the query is executed", () => {
		const page = createPage();
		assert.throws(() => page.CFWQuery.render("#unknown", createResult([])), /element for the result does not exist: #unknown/);
		assert.throws(() => page.CFWQuery.render(null, createResult([])), /does not exist/);
		assert.throws(() => page.CFWQuery.render(page.$("#unknown"), createResult([])), /does not exist/);
		assert.throws(() => new page.CFWQuery("| source random").execute("#unknown"), /does not exist/);
	});

	//================================================================
	// Compares the result with and without a target, and checks that it is on the
	// page.
	//================================================================
	it("execute(target) returns the same as execute() and shows it", () => {
		//-------------------------------------------
		// Execute with and without a target
		const page = createPage();
		const query = '| metadata name="A" title=true | source direct | keep NAME, VALUE';
		const plain = new page.CFWQuery(query).data(RECORDS).execute();
		const shown = new page.CFWQuery(query).data(RECORDS).execute(page.target);

		//-------------------------------------------
		// Check the result and the page
		assert.deepEqual(shown.payload[0].records.map(record => record.NAME), plain.payload[0].records.map(record => record.NAME));
		assert.equal(page.target.querySelector(".cfwq-title").textContent, "A");
		assert.match(page.target.textContent, /Aurora/);
	});

	//================================================================
	// Results cannot be shown without jQuery. A message says so, and the website
	// still gets the result.
	//================================================================
	it("shows a message if jQuery is missing, the result is still returned", () => {
		const page = createPage([]);
		const result = new page.CFWQuery("| source empty records=2").execute(page.target);
		assert.equal(result.payload[0].records.length, 2);
		assert.match(page.target.textContent, /needs the library jQuery 3, but it is not loaded/);
	});

	//================================================================
	// If a query fails, the user sees the message and details to find the mistake.
	//================================================================
	it("shows messages and the payload if success is false", () => {
		//-------------------------------------------
		// Own result with dangerous texts
		const page = createPage();
		page.CFWQuery.render(page.target, { success: false, messages: [{ type: "ERROR", message: "Broken "+EVIL }], payload: [{ debug: EVIL }] });
		assert.match(page.target.querySelector(".cfwq-message-error").textContent, /^Broken <img/);
		assert.match(page.target.querySelector("details pre").textContent, /"debug": "<img/);
		assertHarmless(page);

		//-------------------------------------------
		// Query with a mistake
		const result = new page.CFWQuery("| source unknownsource").execute(page.target);
		assert.equal(result.success, false);
		assert.ok(page.target.querySelector(".cfwq-message") !== null);
	});

	//================================================================
	// If a query cannot be parsed, the result contains debug information about the
	// position of the mistake. It is shown as a table, like every other result.
	//================================================================
	it("shows the debug information of a parser error as a table", () => {
		//-------------------------------------------
		// Debug information in the result
		const QUERY = "| source random records=100 ;!;";
		const page = createPage();
		const result = new page.CFWQuery(QUERY).execute(page.target);
		assert.equal(result.success, false);
		assert.equal(result.payload.length, 1);
		const records = JSON.parse(JSON.stringify(result.payload[0].records));
		assert.deepEqual(records, [
			  { KEY: "Description", VALUE: "This result contains debug information to analyze the error which occured during the parsing of the query." }
			, { KEY: "Query Before Issue", VALUE: "| source random records=" }
			, { KEY: "Query After Issue", VALUE: ";!;" }
			, { KEY: "Last Token", VALUE: { type: "LITERAL_NUMBER", value: "100", position: 24 } }
			, { KEY: "Next Token", VALUE: { type: "OPERATOR_NOT", value: "!", position: 29 } }
			, { KEY: "Current Token", VALUE: { type: "SIGN_SEMICOLON", value: ";", position: 28 } }
			, { KEY: "Current Token Index", VALUE: 6 }
			, { KEY: "Query Part Count", VALUE: 2 }
			, { KEY: "Full Query", VALUE: QUERY }
		]);

		//-------------------------------------------
		// Message and table in the page
		const getTexts = selector => [...page.target.querySelectorAll(selector)].map(element => element.textContent);
		assert.match(getTexts(".cfwq-message-error").join(), /^Expected command name/);
		assert.deepEqual(getTexts("tbody tr td:first-child"), records.map(record => record.KEY));
		assert.equal(getTexts("tbody tr:last-child td:last-child")[0], QUERY);
		assert.match(getTexts("tbody tr:nth-child(5) td:last-child")[0], /OPERATOR_NOT/);
		assert.equal(page.target.querySelector("details"), null);

		//-------------------------------------------
		// Dangerous texts in the query stay text
		new page.CFWQuery("| source empty ;!; "+EVIL).execute(page.target);
		assert.ok(getTexts("tbody tr:last-child td:last-child")[0].includes(EVIL));
		assertHarmless(page);
	});

	/*****************************************************************************************************
	 * Every message has a button to remove it, and there is a link to remove all of them. The result
	 * itself always stays.
	 *****************************************************************************************************/
	describe("messages can be removed", () => {

		const MESSAGES = [{ type: "INFO", message: "one" }, { type: "WARNING", message: "two" }, { type: "ERROR", message: "three" }];
		const show = (messages = MESSAGES, result = createResult(RECORDS), page = createPage()) => {
			page.CFWQuery.render(page.target, { ...result, messages });
			const getAll = selector => [...page.target.querySelectorAll(selector)];
			return {
				  page, getAll
				, getTexts: () => getAll(".cfwq-message").map(element => element.textContent)
				, getButtons: () => getAll(".cfwq-message .cfwq-message-remove")
				, getLinks: () => getAll("button").filter(button => button.textContent === "Remove All")
			};
		};
		const assertResultIsShown = page => assert.equal(page.target.querySelectorAll("tbody tr").length, RECORDS.length);

		//================================================================
		// Removes one message after the other. The link 'Remove All' disappears together
		// with the last message.
		//================================================================
		it("with the 'x' of each message, the last one also removes the link", () => {
			//-------------------------------------------
			// Check the messages and buttons
			const { page, getTexts, getButtons, getLinks } = show();
			assert.deepEqual(getTexts(), ["one", "two", "three"]);
			assert.equal(getButtons().length, 3);
			assert.ok(getButtons().every(button => button.getAttribute("aria-label") === "Remove message"));

			//-------------------------------------------
			// Remove the messages one by one
			getButtons()[1].click();
			assert.deepEqual(getTexts(), ["one", "three"]);
			getButtons()[0].click();
			assert.deepEqual(getTexts(), ["three"]);
			assert.equal(getLinks().length, 1);
			getButtons()[0].click();
			assert.deepEqual(getTexts(), []);
			assert.equal(getLinks().length, 0);

			//-------------------------------------------
			// Check that the result is still there
			assertResultIsShown(page);
			assert.deepEqual(page.errors, []);
		});

		//================================================================
		// A single click removes all messages and the link itself.
		//================================================================
		it("with 'Remove All', which also removes the link", () => {
			const { page, getTexts, getLinks } = show();
			assert.equal(getLinks().length, 1);
			getLinks()[0].click();
			assert.deepEqual(getTexts(), []);
			assert.equal(getLinks().length, 0);
			assertResultIsShown(page);
			assert.deepEqual(page.errors, []);
		});

		//================================================================
		// Users of a keyboard must not lose their position when a message is removed:
		// the focus moves to the next button.
		//================================================================
		it("the focus moves to another message", () => {
			const { page, getButtons } = show();
			for(const [index, expected] of [[1, 1], [1, 0]]) {
				getButtons()[index].focus();
				getButtons()[index].click();
				assert.equal(page.document.activeElement, getButtons()[expected]);
			}
		});

		//================================================================
		// Messages can also be inside of a result, for example of a chart with an
		// unknown type. The link has to remove these as well.
		//================================================================
		it("also the messages inside of the results", () => {
			const chart = createResult([{ T: 1, V: 1 }], { as: "chart", type: "unknowntype" });
			for(const messages of [[], MESSAGES]) {
				const { getTexts, getLinks, getButtons } = show(messages, chart);
				assert.equal(getTexts().length, messages.length + 1);
				assert.equal(getButtons().length, messages.length + 1);
				assert.equal(getLinks().length, 1);
				getLinks()[0].click();
				assert.deepEqual(getTexts(), []);
				assert.equal(getLinks().length, 0);
			}
		});

		//================================================================
		// Removing messages only counts for the current result. The next one shows its
		// messages again.
		//================================================================
		it("no link without messages, the next result shows its own messages", () => {
			const { page, getLinks } = show([]);
			assert.equal(getLinks().length, 0);
			const next = show(MESSAGES, createResult(RECORDS), page);
			next.getLinks()[0].click();
			assert.deepEqual(show(MESSAGES, createResult(RECORDS), page).getTexts(), ["one", "two", "three"]);
			assert.equal(next.getLinks().length, 1);
		});
	});

	//================================================================
	// An empty result, and even a missing one, has to show a text. Otherwise the
	// user would wait for something.
	//================================================================
	it("shows results without messages and payload", () => {
		const page = createPage();
		page.CFWQuery.render(page.target, { success: true, messages: [], payload: [] });
		assert.match(page.target.textContent, /The result is empty/);
		page.CFWQuery.render(page.target, null);
		assert.match(page.target.textContent, /could not be executed/);
	});

	//================================================================
	// A slow query must not replace the result of a newer one. Every call still gets
	// its own result.
	//================================================================
	it("executeAsync: the last call wins, every call returns its result", async () => {
		//-------------------------------------------
		// Newer query with execute()
		const page = createPage();
		const slow = new page.CFWQuery("| source json data='[{\"A\": \"slow\"}]'").executeAsync(page.target);
		new page.CFWQuery("| source json data='[{\"A\": \"newer\"}]'").execute(page.target);
		assert.equal((await slow).payload[0].records[0].A, "slow");
		assert.match(page.target.textContent, /newer/);
		assert.doesNotMatch(page.target.textContent, /slow/);

		//-------------------------------------------
		// Newer query with executeAsync()
		const first = new page.CFWQuery("| source json data='[{\"A\": \"first\"}]'").executeAsync(page.target);
		const second = new page.CFWQuery("| source json data='[{\"A\": \"second\"}]'").executeAsync(page.target);
		await Promise.all([first, second]);
		assert.match(page.target.textContent, /second/);
		assert.doesNotMatch(page.target.textContent, /first/);
	});
});

/*****************************************************************************************************
 * The displays of the command display, for example tables, tiles and panels, together with their
 * settings.
 *****************************************************************************************************/
describe("render: display", () => {

	//================================================================
	// Shows the records with every display. All of them have to be in the built file
	// and in the list of the menu.
	//================================================================
	it("all renderers are part of the built file", () => {
		const page = createPage();
		for(const as of RENDERERS) {
			page.CFWQuery.render(page.target, createResult(RECORDS, { as, bgstylefield: "COLOR", menu: true }));
			assert.equal(page.target.querySelectorAll(".cfwq-message").length, 0, as);
			const select = [...page.target.querySelectorAll(".cfwq-dataviewer-menu select:not(.cfwq-btn)")].at(-1);
			assert.deepEqual([...select.options].map(option => option.value), RENDERERS);
			assert.equal(select.value, as);
		}
		assert.deepEqual(page.errors, []);
	});

	for(const as of RENDERERS) {
		//================================================================
		// Uses HTML with a script everywhere: in names, values, titles, options and
		// metadata. No display may create an element out of it.
		//================================================================
		it(as+": data is never used as HTML", () => {
			const page = createPage();
			const records = [{ [EVIL]: EVIL, NAME: EVIL, LINK: "javascript:window.isHacked=true", OBJECT: { [EVIL]: [EVIL] }, COLOR: EVIL }];
			page.CFWQuery.render(page.target, createResult(records, { as, bgstylefield: "COLOR", textstylefield: "COLOR", titlefields: ["NAME", EVIL], titleformat: "{0}"+EVIL+"{1}", sortoptions: [EVIL], download: true, print: true }
						, { metadata: { name: EVIL, title: true, description: EVIL } }));
			assertHarmless(page);
			assert.deepEqual(page.errors, []);
		});
	}

	//================================================================
	// Executes a query with every display, instead of using a prepared result like
	// the tests above.
	//================================================================
	it("works with real queries for all renderers", () => {
		const page = createPage();
		for(const as of RENDERERS) {
			const result = new page.CFWQuery('| source direct | formatrecord [OK, "cfw-green"] [true, "cfw-red"] | display as='+as+' titlefields=[NAME]').data(RECORDS).execute(page.target);
			assert.equal(result.success, true, as);
			assert.ok(page.target.querySelector(".cfwq-dataviewer-result").childNodes.length > 0, as);
			assert.equal(page.target.querySelectorAll(".cfwq-message").length, 0, as);
		}
	});

	//================================================================
	// The first result has an unknown chart type, the second one an unknown display.
	// The first shows a message, the second is shown as a table.
	//================================================================
	it("a problem with one result does not affect the others, unknown renderers use the table", () => {
		const page = createPage();
		const result = createResult(RECORDS, { as: "chart", type: "unknowntype" });
		result.payload.push(createResult(RECORDS, { as: "unknownrenderer" }).payload[0]);
		page.CFWQuery.render(page.target, result);
		assert.match(page.target.querySelector(".cfwq-message-error").textContent, /chart type 'unknowntype' is not supported/);
		assert.equal(page.target.querySelectorAll("tbody tr").length, 2);
	});

	//================================================================
	// The command metadata can define a title with the duration of the query, and a
	// description. Both are shown above the result.
	//================================================================
	it("metadata: title, duration and the description as text", () => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult(RECORDS, {}, { metadata: { name: "My Title", title: true, titleduration: true, description: "<b>bold</b>" }, execTimeMillis: 1234 }));
		assert.equal(page.target.querySelector(".cfwq-title").textContent, "My Title (1.234s)");
		assert.match(page.target.textContent, /<b>bold<\/b>/);
	});

	//================================================================
	// Defines how many results are shown in one row, and how wide they are.
	//================================================================
	it("globals multidisplay: number, ratios and meta", () => {
		//-------------------------------------------
		// Function that returns the width of the results in each row
		const page = createPage();
		const render = (multidisplay, percents) => {
			const result = createResult(RECORDS, {}, { globals: { multidisplay } });
			result.payload = percents.map(multipercent => ({ ...result.payload[0], metadata: { multipercent } }));
			page.CFWQuery.render(page.target, result);
			return [...page.target.querySelectorAll(".cfwq-row")].map(row => [...row.children].map(column => column.style.width));
		};

		//-------------------------------------------
		// Check number, ratios and meta
		assert.deepEqual(render(2, [null, null, null]), [["50%", "50%"], ["50%"]]);
		assert.deepEqual(render([1, 3], [null, null]), [["25%", "75%"]]);
		assert.deepEqual(render("meta", [30, 70, 50, 100]), [["30%", "70%"], ["50%"], ["100%"]]);
		assert.match(render(99, [null])[0][0], /^16\.666/);
	});

	//================================================================
	// The setting zoom is a percentage for displays. For charts it has another
	// meaning, so it must not change their size.
	//================================================================
	it("display zoom is css zoom, only for numbers and percentages", () => {
		//-------------------------------------------
		// Function that returns the style of the result
		const page = createPage();
		const getZoom = displaySettings => {
			page.CFWQuery.render(page.target, createResult([{ X: 1, Y: 2 }], displaySettings));
			return page.target.querySelector(".cfwq-result").getAttribute("style") ?? "";
		};

		//-------------------------------------------
		// Check numbers, percentages and other values
		assert.match(getZoom({ zoom: 80 }), /zoom: 80%/);
		assert.match(getZoom({ zoom: "75%" }), /zoom: 75%/);
		assert.doesNotMatch(getZoom({ zoom: true }), /zoom/);
		assert.doesNotMatch(getZoom({ as: "chart", xtype: "linear", zoom: true }), /zoom/);
		assert.doesNotMatch(getZoom({ as: "chart", xtype: "linear", zoom: 80 }), /zoom/);
	});

	//================================================================
	// A value may contain signs like {1} or $&, which have a meaning when text is
	// replaced. They must stay as they are.
	//================================================================
	it("titleformat: values with patterns stay as they are", () => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([{ A: "$& {1} $1", B: "b" }], { as: "title", titlefields: ["A", "B"], titleformat: "{0}: {1} {7}!" }));
		assert.equal(page.target.querySelector(".cfwq-title-text").textContent, "$& {1} $1: b !");
	});

	//================================================================
	// The tile gets the color of the worst record. Without any color it is gray.
	//================================================================
	it("tileandbar without colors", () => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([{ A: 1 }], { as: "tileandbar" }));
		assert.ok(page.target.querySelector(".cfwq-summary").classList.contains("bg-cfw-gray"));
		page.CFWQuery.render(page.target, createResult(RECORDS, { as: "tileandbar", bgstylefield: "COLOR" }));
		assert.ok(page.target.querySelector(".cfwq-summary").classList.contains("bg-cfw-red"));
	});

	//================================================================
	// The display can also be changed with the parameter settings, here the header
	// is not narrow anymore.
	//================================================================
	it("properties accepts its settings with both names", () => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult(RECORDS, { as: "properties", settings: { narrow: false } }));
		assert.equal(page.target.querySelector(".cfwq-card-header").classList.contains("cfwq-narrow"), false);
	});

	//================================================================
	// The parameter settings can be an object or a text with JSON. Text that is not
	// valid shows a message.
	//================================================================
	it("settings can be an object or a string with JSON", () => {
		const page = createPage();
		for(const settings of [{ delimiter: ";" }, '{"delimiter": ";"}']) {
			page.CFWQuery.render(page.target, createResult([{ A: 1, B: 2 }], { as: "csv", settings }));
			assert.equal(page.target.querySelector("code").textContent, '"A";"B"\r\n"1";"2"\r\n');
		}
		page.CFWQuery.render(page.target, createResult([{ A: 1 }], { as: "csv", settings: "{broken" }));
		assert.match(page.target.querySelector(".cfwq-message-error").textContent, /'settings' is not valid JSON/);
	});

	//================================================================
	// The number of columns depends on the size of the map. If the rows could change
	// the size of the map, it would be calculated again and again.
	//================================================================
	it("statusmap: the size of the map does not depend on its rows, the observer stops when it is removed", () => {
		//-------------------------------------------
		// Page that remembers who observes a size
		const observers = [];
		const page = createPage(undefined, { beforeLoad: window => {
			window.ResizeObserver = class {
				constructor(callback) { this.callback = callback; observers.push(this); }
				observe(element) { this.element = element; }
				disconnect() { this.isDisconnected = true; }
				trigger(width, height) { this.callback([{ contentRect: { width, height } }]); }
			};
		} });

		//-------------------------------------------
		// Show the map
		const records = Array.from({ length: 100 }, (unused, index) => ({ INDEX: index }));
		page.CFWQuery.render(page.target, createResult(records, { as: "statusmap", menu: false }));

		//-------------------------------------------
		// Check which element is observed
		const observer = observers.find(entry => entry.element.classList.contains("cfwq-statusmap-wrapper"));
		const map = page.target.querySelector(".cfwq-statusmap");
		assert.equal(observer.element, map.parentElement, "the wrapper is observed, not the map");
		assert.match(fs.readFileSync(new URL("../../src/render/cfwquery.css", import.meta.url), "utf8"), /\.cfwq-statusmap \{ position: absolute; inset: 0;/);

		//-------------------------------------------
		// Change the size
		observer.trigger(400, 100);
		assert.match(map.style.gridTemplateColumns, /repeat\(20/);
		observer.trigger(405, 102);
		assert.match(map.style.gridTemplateColumns, /repeat\(20/, "less than 10% is ignored");
		observer.trigger(100, 100);
		assert.match(map.style.gridTemplateColumns, /repeat\(10/);

		//-------------------------------------------
		// Replace the map
		page.CFWQuery.render(page.target, createResult(records));
		observer.trigger(0, 0);
		assert.equal(observer.isDisconnected, true);
	});

	//================================================================
	// Tiles only show some of the fields. The window with the details shows all of
	// them, as text.
	//================================================================
	it("a click on a tile shows the details, Escape closes them", () => {
		//-------------------------------------------
		// Click on a tile
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([{ NAME: EVIL, VALUE: 1, HIDDEN: "all fields" }], { as: "tiles", visiblefields: ["NAME"] }));
		page.$(".cfwq-tile").trigger("click");
		assert.match(page.document.querySelector(".cfwq-modal").textContent, /all fields/);
		assertHarmless(page);

		//-------------------------------------------
		// Close the window with Escape
		page.document.dispatchEvent(new page.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
		assert.equal(page.document.querySelector(".cfwq-modal"), null);
	});
});

/*****************************************************************************************************
 * The displays which show the records as text: CSV, JSON, XML and a table made of letters. The
 * record contains quotes, line breaks, null and HTML.
 *****************************************************************************************************/
describe("render: text formats", () => {

	const RECORD = { "A \"1\"": "x & <b>\"q\"</b>", "B": "line1\nline2", "C": null, "D": { k: "<&>" } };
	const getText = (as, record = RECORD, settings = undefined) => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([record], { as, settings }));
		assertHarmless(page);
		return page.target.querySelector("code").textContent;
	};

	//================================================================
	// Quotes are doubled, line breaks are written as \n, and null is empty. The
	// delimiter can be changed.
	//================================================================
	it("csv", () => {
		assert.equal(getText("csv"), '"A ""1""","B","C","D"\r\n"x & <b>""q""</b>","line1\\nline2","","{""k"":""<&>""}"\r\n');
		assert.equal(getText("csv", { A: 1, B: 2 }, { delimiter: " | " }), '"A" | "B"\r\n"1" | "2"\r\n');
	});

	//================================================================
	// The text can be parsed again, and is the same record as before.
	//================================================================
	it("json", () => { assert.deepEqual(JSON.parse(getText("json")), [RECORD]); });

	//================================================================
	// Reads the text with the parser of the browser. Names that are not allowed in
	// XML are changed.
	//================================================================
	it("xml is valid", () => {
		//-------------------------------------------
		// Parse XML
		const xml = getText("xml", { ...RECORD, "1 st <Field>": 1, "Größe": 2 });
		const page = createPage([]);
		const parsed = new page.window.DOMParser().parseFromString(xml, "text/xml");
		assert.equal(parsed.querySelector("parsererror"), null);

		//-------------------------------------------
		// Check names and values
		const values = Object.fromEntries([...parsed.querySelector("record").children].map(element => [element.tagName, element.textContent]));
		assert.deepEqual(values, { "A__1_": 'x & <b>"q"</b>', B: "line1\nline2", C: "", D: '{"k":"<&>"}', "_1_st__Field_": "1", "Größe": "2" });
	});

	//================================================================
	// All columns are aligned, so every line has the same width.
	//================================================================
	it("texttable", () => {
		const lines = getText("texttable").split("\r\n");
		assert.equal(lines[1], '| A "1"          | B            | C | D           |');
		assert.equal(lines[3], '| x & <b>"q"</b> | line1\\nline2 |   | {"k":"<&>"} |');
		assert.equal(new Set(lines.filter(line => line !== "").map(line => line.length)).size, 1, "all lines have the same width");
	});

	//================================================================
	// The download contains the records of all pages and not only the visible ones,
	// and the values without any formats.
	//================================================================
	it("downloads contain the plain values of all records", async () => {
		//-------------------------------------------
		// Page that keeps the downloaded file
		const page = createPage();
		const blobs = [];
		page.window.URL.createObjectURL = blob => { blobs.push(blob); return "blob:x"; };
		page.window.URL.revokeObjectURL = () => {};
		page.window.HTMLAnchorElement.prototype.click = () => {};

		//-------------------------------------------
		// Download as CSV
		const records = Array.from({ length: 60 }, (unused, index) => ({ A: "<"+index+">" }));
		page.CFWQuery.render(page.target, createResult(records, { download: true }));
		page.$(page.target).find("select.cfwq-btn").val("csv").trigger("change");

		//-------------------------------------------
		// Check the content of the file
		const text = await new Promise(resolve => {
			const reader = new page.window.FileReader();
			reader.onload = () => resolve(reader.result);
			reader.readAsText(blobs[0]);
		});
		assert.equal(text.split("\r\n").length, 62);
		assert.match(text, /"<59>"/);
	});
});

/*****************************************************************************************************
 * The menu and the pages around a display: page size, filter, sorting, download and print.
 *****************************************************************************************************/
describe("render: dataviewer", () => {

	const records = Array.from({ length: 95 }, (unused, index) => ({ INDEX: index, NAME: (index % 2 === 0) ? "even" : "odd", GROUP: index % 3 }));
	const create = (displaySettings = {}, data = records) => {
		const page = createPage();
		page.CFWQuery.render(page.target, createResult(data, displaySettings));
		const getRows = column => [...page.target.querySelectorAll("tbody tr")].map(row => row.children[column].textContent);
		const getSelect = label => page.$(page.target).find("label").filter((index, element) => element.textContent.startsWith(label)).find("select, input");
		const getButton = label => page.target.querySelector('[aria-label="'+label+'"]');
		return { page, getRows, getSelect, getButton };
	};

	//================================================================
	// The buttons for the pages can be used with the keyboard, and are disabled if
	// there is nowhere to go.
	//================================================================
	it("pages have real buttons", () => {
		//-------------------------------------------
		// Check the first page
		const { page, getRows, getButton } = create({ defaultsize: 10 });
		assert.equal(getRows(0).length, 10);
		assert.equal(getButton("First page").disabled, true);
		for(const button of page.target.querySelectorAll(".cfwq-pages > *")) { assert.equal(button.tagName, "BUTTON"); }

		//-------------------------------------------
		// Change the page
		getButton("Last page").click();
		assert.deepEqual(getRows(0), ["90", "91", "92", "93", "94"]);
		assert.equal(page.target.querySelector("[aria-current=page]").textContent, "10");
		getButton("Previous page").click();
		assert.equal(getRows(0)[0], "80");
		assert.match(page.target.querySelector("nav").textContent, /95 Items on 10 Pages/);
	});

	//================================================================
	// The filter searches in all values and ignores upper and lower case. Only the
	// sign * has a meaning, all others are text.
	//================================================================
	it("filter: special characters are text, * matches everything", () => {
		//-------------------------------------------
		// Text with special characters, starting on the last page
		const { getRows, getSelect, getButton, page } = create({ defaultsize: 10 }, [...records, { INDEX: 1000, NAME: "(* [special", GROUP: 0 }]);
		getButton("Last page").click();
		getSelect("Filter").val("(*").trigger("change");
		assert.deepEqual(getRows(0), ["1000"], "the page is corrected and the filter is not a regular expression");
		getSelect("Filter").val("[SPEC").trigger("change");
		assert.deepEqual(getRows(0), ["1000"]);

		//-------------------------------------------
		// With the sign *
		getSelect("Filter").val('index":7*odd').trigger("change");
		assert.deepEqual(getRows(0), ["7", "71", "73", "75", "77", "79"]);

		//-------------------------------------------
		// Without any match
		getSelect("Filter").val("nothing has this").trigger("change");
		assert.deepEqual(getRows(0), []);
		assert.match(page.target.querySelector("nav").textContent, /0 Items on 1 Page/);
	});

	//================================================================
	// Every option of the menu can have multiple fields with their own direction. It
	// is also available in reversed order.
	//================================================================
	it("sorts by multiple fields with their directions", () => {
		//-------------------------------------------
		// Check the options
		const { getRows, getSelect } = create({ defaultsize: 200, sortoptions: { "By Name": [["NAME", "GROUP", "INDEX"], ["asc", "desc", "desc"]], "By Index": [["INDEX"], ["desc"]] } });
		assert.deepEqual([...getSelect("Sort")[0].options].map(option => option.textContent), ["↑ By Name", "↑ By Index", "↓ By Name", "↓ By Index"]);

		//-------------------------------------------
		// Check the order of the records
		const expected = [...records].sort((a, b) => a.NAME.localeCompare(b.NAME) || b.GROUP - a.GROUP || b.INDEX - a.INDEX);
		assert.deepEqual(getRows(0), expected.map(record => String(record.INDEX)));
		getSelect("Sort").val("3").trigger("change");
		assert.equal(getRows(0)[0], "0");
	});

	//================================================================
	// The menu and the pages can be hidden, or only shown at one place.
	//================================================================
	it("menu and pagination can be changed", () => {
		//-------------------------------------------
		// Hide the menu or the pages
		assert.equal(create({ menu: false }).page.target.querySelector(".cfwq-dataviewer"), null);
		assert.equal(create({ menu: "none" }).getRows(0).length, 95);
		assert.equal(create({ pagination: false }).getRows(0).length, 95);
		assert.equal(create({ pagination: "top" }).page.target.querySelectorAll("nav").length, 1);
		assert.equal(create({}).page.target.querySelectorAll("nav").length, 2);

		//-------------------------------------------
		// Menu that is opened with a button
		const { page } = create({ menu: "button" });
		const menu = page.target.querySelector(".cfwq-dataviewer-menu");
		assert.equal(menu.style.display, "none");
		page.target.querySelector('[aria-label="Menu"]').click();
		assert.notEqual(menu.style.display, "none");
	});

	//================================================================
	// The user selects the columns, then the print view is opened in a new window.
	// The columns that are not selected are missing.
	//================================================================
	it("print: the selected columns are shown in a new window", () => {
		//-------------------------------------------
		// Prepare the new window
		const { page } = create({ print: true }, [{ A: EVIL, B: "hidden" }]);
		const view = createPage([]);
		page.window.open = () => ({ document: view.document, focus: () => {} });

		//-------------------------------------------
		// Hide a column and create the print view
		page.$(page.target).find(".cfwq-btn").filter((index, element) => element.textContent === "Print").trigger("click");
		page.$(".cfwq-column-list input").eq(1).prop("checked", false);
		page.$(".cfwq-modal-body .cfwq-btn").filter((index, element) => element.textContent === "Create Print View").trigger("click");

		//-------------------------------------------
		// Check the print view
		assert.match(view.document.body.textContent, /<img src=x/);
		assert.doesNotMatch(view.document.body.querySelector(".cfwq").textContent, /hidden/);
		assert.equal(view.document.querySelectorAll("img").length, 0);
	});

	//================================================================
	// Nobody can scroll on paper. Long words get positions where they can be
	// wrapped, but copying the text must return the original.
	//================================================================
	it("print: tables have no scrollbars, long words can be wrapped", () => {
		//-------------------------------------------
		// Create the print view
		const long = "https://example.test/"+"x".repeat(100);
		const { page } = create({ print: true, sticky: true }, [{ A: long, B: "short" }]);
		const view = createPage([]);
		page.window.open = () => ({ document: view.document, focus: () => {} });
		const click = (parent, text) => page.$(parent).find(".cfwq-btn").filter((index, element) => element.textContent === text).trigger("click");
		click(page.target, "Print");
		click(".cfwq-modal-body", "Create Print View");

		//-------------------------------------------
		// Check that nothing is cut off
		const wrapper = view.document.querySelector(".cfwq-table-wrapper");
		const { overflow, maxHeight } = view.window.getComputedStyle(wrapper);
		assert.deepEqual({ overflow, maxHeight }, { overflow: "visible", maxHeight: "none" });

		//-------------------------------------------
		// Check the long word
		const [first, second] = wrapper.querySelectorAll("td");
		assert.equal(first.textContent, long, "the text is unchanged");
		assert.equal(first.querySelector("a").href, long);
		assert.equal(first.querySelectorAll("wbr").length, 3);
		assert.equal(second.querySelectorAll("wbr").length, 0);
	});
});

/*****************************************************************************************************
 * The file cfwquery.css: it needs all used classes and colors, and must not change the styles of the
 * website.
 *****************************************************************************************************/
describe("css", () => {

	const root = new URL("../../src/", import.meta.url);
	const css = fs.readFileSync(new URL("render/cfwquery.css", root), "utf8");
	const code = fs.readdirSync(root, { recursive: true }).filter(name => /^(render|editor|manual).*\.js$/.test(name))
					.map(name => fs.readFileSync(new URL(name.replaceAll("\\", "/"), root), "utf8")).join("\n").replaceAll('"+"', "");

	//================================================================
	// Collects the names of all classes in the code, and checks that they are
	// defined in the file.
	//================================================================
	it("every class used in the code is defined", () => {
		//-------------------------------------------
		// Classes without own styles: ids, prefixes and names only used to find elements
		const NOT_STYLED = ["cfwq-editor-hint-", "cfwq-message-", "cfwq-style", "cfwq-boxplot-offset", "cfwq-modal-body", "cfwq-title-text", "cfwq-table-hover", "cfwq-table-striped"
							, "cfwq-property", "cfwq-dark", "cfwq-columns"];

		//-------------------------------------------
		// Compare the code with the file, without variables like --cfwq-line
		const used = new Set(code.match(/(?<!--)cfwq-[a-z][a-z0-9-]*/g));
		const missing = [...used].filter(name => !css.includes("."+name) && !NOT_STYLED.includes(name));
		assert.deepEqual(missing, []);
	});

	//================================================================
	// Every color of CFW is needed for backgrounds, texts, borders and tables.
	//================================================================
	it("has all colors", () => {
		const colors = [...code.matchAll(/"cfw-([a-z]+)": \[/g)].map(match => match[1]);
		assert.ok(colors.length >= 17);
		for(const color of colors) {
			for(const prefix of [".bg-cfw-", ".text-cfw-", ".border-cfw-", ".table-cfw-"]) { assert.ok(css.includes(prefix+color), prefix+color); }
		}
	});

	const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes cfwq-[^{]+\{[^{}]*\{[^{}]*\}\s*\}/g, "").replace(/@media[^{]+\{/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
						.flatMap(([, selectors, body], index) => selectors.split(",").map(selector => ({ selector: selector.trim(), body, index })));

	//================================================================
	// All rules have to start with a class of CFWQuery.
	//================================================================
	it("does not affect the rest of the website", () => {
		for(const { selector } of rules) { assert.match(selector, /^(:where\()?\.(cfwq|CodeMirror-hints\.cfwq)/); }
	});

	//================================================================
	// If a query defines a color for an element, no other rule of the file may
	// replace it. For every type of element, the rules are compared like a browser
	// does it.
	//================================================================
	it("colors of a query win against the default colors", () => {

		//-------------------------------------------
		// Calculate which rule is stronger
		// :where() has no specificity. All selectors of the file only consist of classes, attributes, pseudo
		// classes and elements
		const getSpecificity = selector => {
			const text = selector.replace(/:where\([^)]*\)/g, "");
			const classes = (text.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):(?!not)[\w-]+/g) ?? []).length;
			const elements = (text.replace(/\.[\w-]+|\[[^\]]*\]|::?[\w-]+(\([^)]*\))?/g, " ").match(/[a-z][\w]*/g) ?? []).length;
			return classes * 100 + elements;
		};

		//-------------------------------------------
		// Prepare a page
		const PROPERTIES = { bg: /background(-color)?:/, text: /(^|[;\s])color:/, border: /border(-color|-left|-top|-right|-bottom)?:/, table: /background(-color)?:/ };
		const page = createPage([]);
		const root = page.document.createElement("div");
		root.className = "cfwq";
		page.document.body.append(root);

		//-------------------------------------------
		// Elements as they are created by the renderers, "X" gets the color
		const ELEMENTS = {
			  bg: ['<div class="cfwq-tiles cfwq-tiles-labels"><div class="cfwq-tile cfwq-clickable X"></div></div>', '<div class="cfwq-tiles"><div class="cfwq-tile cfwq-clickable X"></div></div>'
				, '<div class="cfwq-card"><div class="cfwq-card-header cfwq-panel-header cfwq-narrow X" aria-expanded="true"></div></div>', '<div class="cfwq-card"><div class="cfwq-colorbar X"></div></div>'
				, '<table class="cfwq-table"><tbody><tr><td><span class="cfwq-format cfwq-badge cfwq-null X"></span></td></tr></tbody></table>'
				, '<div class="cfwq-statuslist"><div class="cfwq-statuslist-item"><div class="cfwq-clickable X"></div></div></div>', '<div class="cfwq-tileandbar"><div class="cfwq-summary cfwq-clickable X"></div></div>'
				, '<div class="cfwq-statusbar"><div class="cfwq-clickable X"></div></div>', '<div class="cfwq-statusmap-wrapper"><div class="cfwq-statusmap"><div class="cfwq-clickable X"></div></div></div>'
				, '<div class="cfwq-titles"><div class="X"></div></div>', '<div class="cfwq-boxplot"><div class="cfwq-boxplot-box X"></div></div>']
			, text: ['<div class="cfwq-tiles"><div class="cfwq-tile X"></div></div>', '<div class="cfwq-card X"></div>', '<span class="cfwq-format cfwq-badge cfwq-null X"></span>'
				, '<table class="cfwq-table cfwq-table-striped"><tbody><tr class="X"></tr></tbody></table>', '<div class="cfwq-tileandbar"><div class="cfwq-summary X"></div></div>', '<span class="cfwq-indicator X"></span>']
			, border: ['<div class="cfwq-panels"><div class="cfwq-card X"></div></div>', '<div class="cfwq-cards"><div class="cfwq-card X"></div></div>', '<span class="cfwq-format cfwq-badge X"></span>']
			, table: ['<div class="cfwq-table-wrapper cfwq-sticky"><table class="cfwq-table cfwq-table-striped cfwq-table-hover cfwq-table-narrow"><tbody><tr class="X"><td></td></tr></tbody></table></div>']
		};

		//-------------------------------------------
		// Compare the rules for all colors and elements
		const colors = [...code.matchAll(/"(cfw-[a-z]+)": \[/g)].map(match => match[1]);
		for(const [prefix, htmlList] of Object.entries(ELEMENTS)) {
			for(const color of colors) {
				const colorRule = rules.find(rule => rule.selector.startsWith(".cfwq ."+prefix+"-"+color) && rule.selector.replace(" > td", "").endsWith(color));
				assert.ok(colorRule !== undefined, prefix+"-"+color);
				for(const html of htmlList) {
					root.innerHTML = html.replace("X", prefix+"-"+color);
					const element = root.querySelector("."+prefix+"-"+color+((prefix === "table") ? " > td" : ""));
					assert.ok(element.matches(colorRule.selector));

					for(const rule of rules.filter(entry => entry !== colorRule && PROPERTIES[prefix].test(entry.body))) {
						// a mouse over the row changes the shadow only, the other states do not matter here
						if(/:(hover|focus-visible|disabled)|::/.test(rule.selector) || !element.matches(rule.selector)) { continue; }
						const difference = getSpecificity(colorRule.selector) - getSpecificity(rule.selector);
						assert.ok(difference > 0 || (difference === 0 && colorRule.index > rule.index), rule.selector+" wins against "+colorRule.selector);
					}
				}
			}
		}
	});
});
