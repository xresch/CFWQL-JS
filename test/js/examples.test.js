/**************************************************************************************************************
 * Tests for the example page index.html: the tabs, all example queries and the tab "Your Data".
 *
 * The examples of the tab "Web" need the internet, they are executed by scripts/test-browser-examples.mjs.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getExpectedMessages } from "../support/exampleMessages.js";
import { openExamplePage } from "../support/page.js";

/** Name of the tab, and the commands that need at least one example. */
const TABS = {
	  "Your Data": ["source direct"]
	, "Display": ["display", "displayfields"]
	, "Charts": ["chart", "chartfields"]
	, "Format": ["formatfield", "formatboxplot", "formatcss", "formatlink", "formatquery"]
	, "Sort and Filter": ["filter", "sort", "hide", "keep", "move", "remove", "rename", "unhide"]
	, "Stats": ["stats", "statsmatrix", "aggregate", "crates", "topN"]
	, "Objects & Arrays": ["unbox", "maparrays"]
	, "Time": ["source random", "crates", "formatfield"]
	, "Compare": ["resultcompare"]
	, "Web": ["source web"]
	, "Multi Queries & Results": ["resultcompare", "resultconcat", "resultcopy", "resultjoin", "resultremove"]
	, "Data Analytics & Finance": ["bollbands", "changepoint", "crates", "decompose", "forwardfill", "index", "movavg", "movdiff", "movoutlier"
									, "movstdev", "outlier", "percentiles", "psar", "resultcompare", "rsi", "score"]
	, "Debugging": ["message", "set", "off", "metadata", "aggregate", "top"]
};
const NAMES = Object.keys(TABS);

/** Name of the tab, and the functions that need at least one example. */
const FUNCTIONS = {
	  "Objects & Arrays": ["object", "objectLookup", "tojson", "clone", "type", "array", "arrayAdd", "arrayConcat", "arrayDedup", "arrayLookup"
							, "arrayReverse", "arraySplit", "arrayStringify", "split", "distinct", "length", "contains", "indexof"]
	, "Time": ["now", "earliest", "latest", "earliestSet", "latestSet", "timeformat", "timeparse", "timeoffset", "timeround", "timetruncate"
				, "timeframeDuration", "timeframeOffset", "interval", "intervalpoints", "intervalunit"]
	, "Web": ["sourceEach", "sourcepage", "sourceWebResponse"]
	, "Debugging": ["message", "type", "isundef", "isnull", "isnullorempty", "countnulls", "length", "trim", "literal", "split"]
};

/** Objects of the page have other prototypes than the ones of the test. */
const plain = value => JSON.parse(JSON.stringify(value));

/**************************************************************************************************************
 * Opens the page and waits for the result of the first query.
 **************************************************************************************************************/
async function open() {
	const page = openExamplePage();
	const { document, window } = page;
	const editor = page.evaluate("editor");

	const getElement = id => document.getElementById(id);
	const getTabs = () => [...document.querySelectorAll("#example-tabs [role=tab]")];
	const getTab = name => getTabs().find(tab => tab.textContent === name);
	const getPage = tab => getElement(tab.getAttribute("aria-controls"));
	const getButtons = tab => [...getPage(tab).querySelectorAll(".samples button")];
	const getExample = (tab, name) => getButtons(getTab(tab)).find(button => button.textContent === name);

	/** Waits until something is true, the page needs some time to read files and to execute queries. */
	const waitFor = async (what, condition) => {
		for(let i = 0; i < 500; i++) {
			if(condition()) { return; }
			await new Promise(resolve => setTimeout(resolve, 10));
		}
		throw new Error("Waited for: "+what);
	};
	/** Executes an action that starts a query, and returns the result of this query. */
	const getResult = async action => {
		const before = page.evaluate("lastResult");
		await action();
		await waitFor("result", () => page.evaluate("lastResult") !== before && !editor.isExecuting);
		return plain(page.evaluate("lastResult"));
	};
	const getRecords = async action => {
		const result = await getResult(action);
		assert.deepEqual(result.messages, []);
		return result.payload[0].records;
	};

	const input = getElement("data-input");
	/** Does what a browser does when text is pasted: replaces the selection and sends the events. */
	const paste = text => {
		input.dispatchEvent(new window.Event("paste", { bubbles: true, cancelable: true }));
		input.setRangeText(text, input.selectionStart, input.selectionEnd, "end");
		input.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));
	};
	const pasteAll = text => { input.select(); paste(text); };

	const createFile = (content, name) => new window.File([(typeof content === "string") ? content : new window.Uint8Array(content)], name);
	/** Same as choosing a file in the window that is opened by the button. */
	const upload = (content, name) => {
		const element = getElement("data-file");
		Object.defineProperty(element, "files", { value: [createFile(content, name)], configurable: true });
		// only the browser itself can set the value of a file
		Object.defineProperty(element, "value", { value: "", writable: true, configurable: true });
		element.dispatchEvent(new window.Event("change", { bubbles: true }));
	};
	const drag = (type, target, content, name = "data.csv") => {
		const event = new window.Event(type, { bubbles: true, cancelable: true });
		event.dataTransfer = (content === undefined) ? { types: ["text/plain"], files: [] } : { types: ["Files"], files: [createFile(content, name)] };
		target.dispatchEvent(event);
		return event;
	};

	await waitFor("first result", () => page.evaluate("lastResult") !== null && !editor.isExecuting);
	return { ...page, editor, input, getElement, getTabs, getTab, getPage, getButtons, getExample, waitFor, getResult, getRecords, paste, pasteAll, upload, drag };
}

/*****************************************************************************************************
 * The tabs with the examples and the navigation of the page: what is visible after loading, and what
 * a click changes.
 *****************************************************************************************************/
describe("example page: tabs", () => {

	//================================================================
	// Checks the names and the order of the tabs. Only the content of the first one
	// is visible.
	//================================================================
	it("all tabs are displayed, 'Your Data' is the first and selected one", async () => {
		const { getTabs, getPage, getElement, errors } = await open();
		assert.deepEqual(getTabs().map(tab => tab.textContent), NAMES);
		assert.deepEqual(getTabs().map(tab => tab.getAttribute("aria-selected")), NAMES.map(name => String(name === "Your Data")));
		assert.deepEqual(getTabs().map(tab => getPage(tab).hidden), NAMES.map(name => name !== "Your Data"));
		assert.equal(getElement("editor-page").hidden, false);
		assert.deepEqual(errors, []);
	});

	//================================================================
	// A new visitor should see something useful: data in the field, a query that
	// uses it, and the result.
	//================================================================
	it("starts with example data in the field, an example query in the editor and its result", async () => {
		//-------------------------------------------
		// Check the data and the query
		const { input, editor, evaluate, document, getExample } = await open();
		assert.match(input.value, /^PRODUCT,CATEGORY,PRICE,SOLD,DATE\nTiramisu,/);
		assert.match(editor.getQuery(), /\| source direct\n/);
		assert.equal(getExample("Your Data", "CSV").getAttribute("aria-pressed"), "true");

		//-------------------------------------------
		// Check the result
		const result = plain(evaluate("lastResult"));
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records.map(({ PRODUCT, REVENUE }) => [PRODUCT, REVENUE])[0], ["Pizza, Margherita", 1775]);
		assert.equal(document.querySelectorAll("#editor .cfwq-editor-results tbody tr").length, 8);
	});

	//================================================================
	// Clicks on all tabs, forth and back. Only the buttons of the clicked tab are
	// visible, and the query in the editor is not changed.
	//================================================================
	it("a click on a tab shows its buttons and hides all others, back and forth", async () => {
		const { getTabs, getPage, getButtons, editor } = await open();
		const query = editor.getQuery();
		for(const tab of [...getTabs(), ...getTabs().reverse()]) {
			tab.click();
			for(const other of getTabs()) {
				assert.equal(other.getAttribute("aria-selected"), String(other === tab));
				assert.equal(getPage(other).hidden, other !== tab);
			}
			assert.ok(getButtons(tab).length >= 5, tab.textContent);
		}
		assert.equal(editor.getQuery(), query, "the query only changes with a click on an example");
	});

	//================================================================
	// Tabs have to work without a mouse. After the last tab, the arrow keys continue
	// with the first one.
	//================================================================
	it("the tabs can be switched with the arrow keys", async () => {
		const { getTabs, getPage, window, document } = await open();
		const press = key => document.activeElement.dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true }));
		getTabs()[0].focus();
		for(const [key, index] of [["ArrowRight", 1], ["ArrowRight", 2], ["ArrowLeft", 1], ["ArrowLeft", 0], ["ArrowLeft", NAMES.length-1], ["ArrowRight", 0]]) {
			press(key);
			assert.equal(document.activeElement, getTabs()[index]);
			assert.equal(getPage(getTabs()[index]).hidden, false);
		}
	});

	//================================================================
	// The page has two groups of tabs. Selecting one in the first group must not
	// change the selection of the other one.
	//================================================================
	it("the tabs of the page and the tabs of the examples do not influence each other", async () => {
		//-------------------------------------------
		// Select a tab of the examples and a tab of the page
		const { getElement, getTab, getPage } = await open();
		getTab("Charts").click();
		getElement("tab-api").click();
		assert.equal(getElement("editor-page").hidden, true);
		assert.equal(getElement("api-page").hidden, false);

		//-------------------------------------------
		// Go back to the editor
		getElement("tab-editor").click();
		assert.equal(getElement("editor-page").hidden, false);
		assert.equal(getPage(getTab("Charts")).hidden, false);
		assert.equal(getPage(getTab("Your Data")).hidden, true);
	});

	//================================================================
	// Clicks on an example and checks the query, the result and that only this
	// button is marked.
	//================================================================
	it("a click on an example loads the query into the editor, executes it and marks the button", async () => {
		//-------------------------------------------
		// Click on an example
		const { document, editor, getTab, getExample, getResult } = await open();
		getTab("Stats").click();
		const button = getExample("Stats", "stats: All Records");
		const result = await getResult(() => button.click());

		//-------------------------------------------
		// Check the query, the result and the button
		assert.match(editor.getQuery(), /\| stats\n\tRECORDS = count\(\)/);
		assert.equal(result.payload[0].records[0].RECORDS, 1000);
		assert.match(document.querySelector("#editor .cfwq-editor-results").textContent, /1000/);
		assert.deepEqual([...document.querySelectorAll(".samples [aria-pressed=true]")], [button]);
	});

	//================================================================
	// The example of the manual is executed in the editor. No button of the examples
	// may be marked, because the query is not one of them.
	//================================================================
	it("'Try it' of the manual opens the editor", async () => {
		const { getElement, document, editor, getResult } = await open();
		getElement("tab-manual").click();
		[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === "keep").click();
		await getResult(() => document.querySelector("#manual .cfwq-try").click());
		assert.equal(getElement("editor-page").hidden, false);
		assert.match(editor.getQuery(), /\| keep INDEX, TIME, FIRSTNAME/);
		assert.equal(document.querySelectorAll(".samples [aria-pressed=true]").length, 0);
	});

	//================================================================
	// Opens the tab and checks the addresses of the three repositories.
	//================================================================
	it("the tab 'Get From Github' lists the repositories", async () => {
		//-------------------------------------------
		// Open the tab
		const { getElement, document } = await open();
		const tab = [...document.querySelectorAll(".navigation [role=tab]")].find(({ textContent }) => textContent === "Get From Github");
		tab.click();

		//-------------------------------------------
		// Check the links
		const page = getElement(tab.getAttribute("aria-controls"));
		assert.equal(page.hidden, false);
		assert.equal(getElement("editor-page").hidden, true);
		assert.deepEqual([...page.querySelectorAll("a")].map(link => link.href), [
			  "https://github.com/xresch/CFWQL-JS"
			, "https://github.com/xresch/CoreFramework"
			, "https://github.com/xresch/EngineeredMonitoringPlatform"
		]);
	});
});

/*****************************************************************************************************
 * All example queries of the page. They have to work, because they are the first thing a visitor
 * tries.
 *****************************************************************************************************/
describe("example page: queries", () => {

	//================================================================
	// Every command that is listed for a tab needs at least one example. The names
	// must be unique, because they are the text of the buttons.
	//================================================================
	it("there are examples for all commands of a tab, with unique names", () => {
		const tabs = openExamplePage().evaluate("EXAMPLE_TABS");
		assert.deepEqual(plain(tabs.map(({ name }) => name)), NAMES);
		for(const { name, examples } of tabs) {
			for(const command of TABS[name]) {
				assert.ok(examples.some(({ query }) => new RegExp("^\\s*\\|\\s*"+command+"\\b", "m").test(query)), name+": "+command);
			}
			assert.equal(new Set(examples.map(example => example.name)).size, examples.length, name);
		}
	});

	//================================================================
	// Adds a tab and examples like it is described at the beginning of examples.js.
	// The empty lines around a query must not be shown in the editor.
	//================================================================
	it("addTab() and addExample() add to the end, without the empty lines around the query", () => {
		//-------------------------------------------
		// Add a tab with examples
		const { evaluate } = openExamplePage();
		const before = plain(evaluate("EXAMPLE_TABS"));
		evaluate('addTab({ id: "my-tab", name: "My Tab", text: "My Text" })');
		evaluate('addExample("First", "\\n| source empty\\n| set\\n\\tA = 1\\n")');
		evaluate('addExampleWithData("Second", "A,B\\n1,2", "\\n| source direct\\n")');

		//-------------------------------------------
		// Check the tabs
		assert.deepEqual(plain(evaluate("EXAMPLE_TABS")), [...before, { id: "my-tab", name: "My Tab", text: "My Text", examples: [
			  { name: "First", query: "| source empty\n| set\n\tA = 1" }
			, { name: "Second", data: "A,B\n1,2", query: "| source direct" }
		] }]);
		assert.equal(new Set(before.map(({ id }) => id)).size, before.length, "every tab has its own id");
	});

	//================================================================
	// Some tabs are mostly about functions. Every function that is listed for them
	// needs at least one example.
	//================================================================
	it("there are examples for all functions of a tab", () => {
		const tabs = openExamplePage().evaluate("EXAMPLE_TABS");
		for(const [tab, functions] of Object.entries(FUNCTIONS)) {
			const { examples } = tabs.find(({ name }) => name === tab);
			for(const name of functions) {
				assert.ok(examples.some(({ query }) => new RegExp("\\b"+name+"\\(").test(query)), tab+": "+name);
			}
		}
	});

	for(const name of NAMES.filter(tab => tab !== "Web")) {
		//================================================================
		// Clicks on every example of the tab. Each one needs records, and must not show
		// a message. Some examples of the tab 'Debugging' have to show messages.
		//================================================================
		it("all examples return records without an unexpected message: "+name, async () => {
			const { document, errors, getTab, getButtons, getResult } = await open();
			getTab(name).click();
			for(const button of getButtons(getTab(name))) {
				const title = name+" / "+button.textContent;
				const { success, messages, payload } = await getResult(() => button.click());
				const expected = getExpectedMessages(name, button.textContent);
				assert.equal(success, !button.textContent.startsWith("Error:"), title);
				assert.deepEqual(messages.map(({ type }) => type), expected, title);
				assert.ok(payload.length > 0 && payload.every(({ records }) => records.length > 0), title+": there is an empty result");
				assert.equal(document.querySelectorAll("#editor .cfwq-message").length, expected.length, title+": message while rendering");
			}
			assert.deepEqual(errors, []);
		});
	}

	//================================================================
	// These examples send requests to other servers. They must be secure, and must
	// not send the data that was entered by the user.
	//================================================================
	it("the examples of 'Web' only use https, and never the data of the user", () => {
		const { examples } = openExamplePage().evaluate("EXAMPLE_TABS").find(({ name }) => name === "Web");
		for(const { name, query } of examples) {
			const addresses = [...query.matchAll(/url\s*=\s*"([^"]+)"/g)].map(match => match[1]);
			assert.ok(addresses.length > 0 && addresses.every(address => address.startsWith("https://")), name);
			assert.doesNotMatch(query, /source direct/, name);
		}
	});
});

/*****************************************************************************************************
 * The tab 'Objects & Arrays': the results have to show what the names and comments of the examples
 * promise.
 *****************************************************************************************************/
describe("example page: Objects & Arrays", () => {

	//================================================================
	// Clicks on the button of an example. The query is loaded into the editor, and
	// its result contains the values of the object.
	//================================================================
	it("objects: create, read, change and convert from text", async () => {
		//-------------------------------------------
		// Create
		const { editor, getTab, getExample, getRecords } = await open();
		getTab("Objects & Arrays").click();
		const run = name => getRecords(() => getExample("Objects & Arrays", name).click());

		const created = await run("Objects: Create");
		assert.match(editor.getQuery(), /DYNAMIC\.price\.currency = "CHF"/);
		assert.deepEqual(created[0].STATIC, { id: 1, name: "Tiramisu", vegetarian: true });
		assert.deepEqual(created.map(({ DYNAMIC }) => DYNAMIC.index), created.map((record, index) => index));
		assert.equal(created[0].DYNAMIC.price.currency, "CHF");
		assert.deepEqual(created[1].FUNCTION, { index: 1, tags: ["sweet", "italian"], size: { height: 5, width: 20 } });

		//-------------------------------------------
		// Read
		const [{ CAKE, ...values }] = await run("Objects: Read Values");
		assert.equal(CAKE.name, "Tiramisu");
		assert.deepEqual(values, { FIELD: "name", NAME: "Tiramisu", AMOUNT: 8, THREE_CAKES: 24, FIRST_LAYER: "biscuit", BY_FIELD: "Tiramisu", MISSING: null });

		//-------------------------------------------
		// Change
		const changed = { name: "Tiramisu", price: 9, isNew: true };
		assert.deepEqual(await run("Objects: Change Values"), [{ ORIGINAL: changed, REFERENCE: changed, CLONE: { name: "Tiramisu", price: 8 } }]);

		//-------------------------------------------
		// Convert from text
		const [converted] = await run("tojson: Text to Object");
		assert.deepEqual([converted.TYPE_OF_TEXT, converted.TYPE_OF_OBJECT], ["string", "object"]);
		assert.deepEqual([converted.NAME, converted.TAGS], ["Tiramisu", ["sweet", "italian"]]);
	});

	//================================================================
	// Checks every value of the examples that read, change and convert arrays.
	//================================================================
	it("arrays: read, change, combine and convert to text", async () => {
		//-------------------------------------------
		// Read and change
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Objects & Arrays", name).click());

		assert.deepEqual(await run("Arrays: Read and Change"), [{
			  CAKES: ["Tiramisu", "Brownie", "Cheesecake"], FIRST: "Tiramisu", LENGTH: 3, HAS_BROWNIE: true, INDEX_OF_BROWNIE: 1
			, CHANGED: ["Tiramisu", "Blondie", "Cheesecake"]
		}]);

		//-------------------------------------------
		// Combine
		assert.deepEqual(await run("Arrays: Add, Join, Reverse, Split"), [{
			  NUMBERS: [1, 2, 3, 3, 4], ADDED: [1, 2, 3, 3, 4, 5], JOINED: [1, 2, 3, 3, 4, "a", "b", "c"]
			, NO_DUPLICATES: [1, 2, 3, 4], REVERSED: [4, 3, 3, 2, 1], SPLITTED: [[1, 2], [3, 3], [4]]
		}]);

		//-------------------------------------------
		// Convert to text
		const [{ ARRAY, LAST, WITH_SEPARATOR, WITH_QUOTES }] = await run("Arrays: From and To Text");
		assert.deepEqual(ARRAY, ["Tiramisu", "Brownie", "Cheesecake"]);
		assert.deepEqual([LAST, WITH_SEPARATOR, WITH_QUOTES], ["Cheesecake", "Tiramisu;Brownie;Cheesecake", "'Tiramisu','Brownie','Cheesecake'"]);
	});

	//================================================================
	// Objects become columns and arrays become rows. Checks the number of rows and
	// the names of the visible columns.
	//================================================================
	it("unbox and maparrays: objects to columns, arrays to rows", async () => {
		//-------------------------------------------
		// Objects to columns
		const { document, getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Objects & Arrays", name).click());
		const getHeaders = () => [...document.querySelectorAll("#editor .cfwq-editor-results thead th")].map(cell => cell.textContent.trim().toLowerCase());

		const columns = await run("unbox: Object to Columns");
		assert.deepEqual(columns.map(({ name, price, origin }) => [name, price, origin]), [["Tiramisu", 8, "Italy"], ["Cheesecake", 7, "Greece"], ["Brownie", 4, "USA"]]);
		assert.deepEqual(getHeaders(), ["id", "name", "price", "origin", "vegan"]);

		//-------------------------------------------
		// Arrays to rows
		const rows = await run("unbox: Array to Rows");
		assert.deepEqual(rows.filter(({ id }) => id === 1).map(({ ingredients }) => ingredients), ["biscuit", "coffee", "mascarpone"]);
		assert.deepEqual([...new Set(rows.map(({ name }) => name))], ["Tiramisu", "Cheesecake", "Brownie"]);

		//-------------------------------------------
		// Several arrays to rows
		const merged = await run("maparrays: Columns to Rows");
		assert.deepEqual(merged.map(({ day, cakes, isOpen }) => [day, cakes, isOpen]), [["Monday", 12, true], ["Tuesday", 18, true], ["Wednesday", 9, false], ["Thursday", 21, true]]);
		assert.deepEqual(getHeaders(), ["day", "cakes", "isopen"]);
	});

	//================================================================
	// The records are random, therefore every record is compared with the list that
	// is used for the lookup.
	//================================================================
	it("lookups and arrays created by 'stats'", async () => {
		//-------------------------------------------
		// Lookups
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Objects & Arrays", name).click());

		const names = { CH: "Switzerland", IT: "Italy", SE: "Sweden", XX: "Unknown" };
		const capitals = { CH: "Bern", IT: "Rome", SE: "Stockholm" };
		for(const { CODE, COUNTRY } of await run("objectLookup: Find by Key")) {
			assert.equal(COUNTRY, names[CODE]);
		}
		for(const { CODE, NAME, CAPITAL } of await run("arrayLookup: Find in a List")) {
			assert.deepEqual([NAME, CAPITAL], [names[CODE], capitals[CODE]]);
		}

		//-------------------------------------------
		// Arrays created by 'stats'
		for(const { COUNT, VALUES, LOCATIONS, NUMBER_OF_LOCATIONS } of await run("stats: Collect Values in Arrays")) {
			assert.equal(VALUES.length, COUNT);
			assert.deepEqual(VALUES, [...VALUES].sort((a, b) => a - b));
			assert.equal(new Set(LOCATIONS).size, NUMBER_OF_LOCATIONS);
		}
	});
});

/*****************************************************************************************************
 * The tab 'Time': calculations with a given time are compared with exact values, all others with the
 * selected time frame. The tests must work in every time zone.
 *****************************************************************************************************/
describe("example page: Time", () => {

	const MINUTE = 60 * 1000;
	const DAY = 24 * 60 * MINUTE;

	/** Same as the format "yyyy-MM-dd HH:mm:ss" in the time zone of the computer. */
	const toLocal = millis => {
		const date = new Date(millis);
		const pad = number => String(number).padStart(2, "0");
		return [date.getFullYear(), pad(date.getMonth()+1), pad(date.getDate())].join("-")+" "+[date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(":");
	};
	const toUTC = millis => new Date(millis).toISOString().substring(0, 19).replace("T", " ");

	//================================================================
	// Clicks on the button of an example. The query is loaded into the editor, and
	// its result contains the selected time frame, by default the last hour.
	//================================================================
	it("shows the selected time frame, and the time of the browser and UTC", async () => {
		//-------------------------------------------
		// Selected time frame
		const { editor, getTab, getExample, getRecords } = await open();
		getTab("Time").click();
		const run = name => getRecords(() => getExample("Time", name).click());

		const [selected] = await run("Selected Time Frame");
		assert.match(editor.getQuery(), /EARLIEST = earliest\("yyyy-MM-dd HH:mm:ss"\)/);
		assert.equal(selected.EARLIEST, toLocal(selected.EARLIEST_MILLIS));
		assert.equal(selected.LATEST, toLocal(selected.LATEST_MILLIS));
		assert.equal(selected.MINUTES, Math.floor((selected.LATEST_MILLIS - selected.EARLIEST_MILLIS) / MINUTE));

		//-------------------------------------------
		// Time zones
		const [zones] = await run("Time Zones: Browser and UTC");
		assert.equal(zones.BROWSER, toLocal(zones.MILLIS));
		assert.equal(zones.UTC, toUTC(zones.MILLIS));
	});

	//================================================================
	// Converts text to time and back to text.
	//================================================================
	it("timeparse and timeformat: from text and to text", async () => {
		//-------------------------------------------
		// Text to time
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Time", name).click());

		const parsed = await run("timeparse: Text to Time");
		assert.deepEqual(parsed.map(({ UTC }) => UTC), ["2026-04-05 16:07:08", "2026-04-05 00:00:00", "2026-04-05 16:07:00", "2026-04-05 14:07:08"]);
		assert.deepEqual(parsed.map(({ MILLIS }) => toUTC(MILLIS)), parsed.map(({ UTC }) => UTC));

		//-------------------------------------------
		// Time to text
		const [{ MILLIS, ...formats }] = await run("timeformat: Formats");
		assert.equal(MILLIS, Date.UTC(2026, 3, 5, 16, 7, 8));
		const date = new Date(MILLIS);
		const [year, month, day, hours, minutes] = toLocal(MILLIS).split(/[- :]/);
		const weekday = date.toLocaleDateString("en", { weekday: "long" });
		const monthName = date.toLocaleDateString("en", { month: "long" });
		assert.deepEqual(formats, {
			  ISO: toLocal(MILLIS).replace(" ", "T")
			, EUROPE: day+"."+month+"."+year+" "+hours+":"+minutes
			, USA: month+"/"+day+"/"+year+" "+String(hours % 12 || 12).padStart(2, "0")+":"+minutes+" "+(hours < 12 ? "AM" : "PM")
			, LONG: weekday+", "+Number(day)+" "+monthName+" "+year
			, SHORT: weekday.substring(0, 3)+" "+Number(day)+" "+monthName.substring(0, 3)
			, ONLY_TIME: hours+":"+minutes+":08.000"
		});
	});

	//================================================================
	// Calculations with a given time, displayed as UTC.
	//================================================================
	it("calculates offsets, rounded times and durations", async () => {
		//-------------------------------------------
		// Offsets
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Time", name).click());

		assert.deepEqual(await run("timeoffset: Add and Subtract"), [{
			  TIME: Date.UTC(2026, 0, 31, 12), UTC: "2026-01-31 12:00", PLUS_90_MINUTES: "2026-01-31 13:30", MINUS_12_HOURS: "2026-01-31 00:00"
			, PLUS_7_DAYS: "2026-02-07 12:00", PLUS_1_MONTH: "2026-02-28 12:00", MINUS_1_YEAR: "2025-01-31 12:00"
		}]);

		//-------------------------------------------
		// Truncated and rounded
		assert.deepEqual(await run("timetruncate and timeround"), [{
			  TIME: Date.UTC(2026, 3, 5, 16, 53, 38), UTC: "2026-04-05 16:53:38"
			, TRUNCATE_MINUTE: "2026-04-05 16:53:00", TRUNCATE_HOUR: "2026-04-05 16:00:00", TRUNCATE_DAY: "2026-04-05 00:00:00"
			, ROUND_5_MINUTES: "2026-04-05 16:55:00", ROUND_15_MINUTES: "2026-04-05 17:00:00", ROUND_2_HOURS: "2026-04-05 16:00:00"
		}]);

		//-------------------------------------------
		// Durations
		assert.deepEqual((await run("Duration between Two Times")).map(({ TASK, MINUTES }) => [TASK, MINUTES]), [["Mix", 12.5], ["Bake", 45], ["Cool Down", 1110]]);
	});

	//================================================================
	// These examples do not use the selected time frame, but their own one.
	//================================================================
	it("uses other time frames than the selected one", async () => {
		//-------------------------------------------
		// Last 7 days, in the right order
		const { getExample, getRecords, getResult } = await open();
		const days = (await getRecords(() => getExample("Time", "earliestSet: Last 7 Days").click())).map(record => record.DAY);
		assert.ok(days.length >= 7, "days: "+days);
		assert.deepEqual(days, [...new Set(days)].sort());

		//-------------------------------------------
		// Previous time frame
		const { payload } = await getResult(() => getExample("Time", "timeframeOffset: Previous Time Frame").click());
		const [selected, previous] = payload.map(({ records }) => records.map(({ TIME }) => TIME));
		assert.ok(Math.max(...previous) <= Math.min(...selected), "the previous time frame ends before the selected one starts");
	});

	//================================================================
	// Checks the groups of the charts: steps with the same size, and every weekday
	// once.
	//================================================================
	it("groups records by steps of time and by weekday", async () => {
		//-------------------------------------------
		// Steps
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Time", name).click());

		const crates = (await run("interval: Chart with Fitting Steps")).map(({ CRATE }) => CRATE);
		const steps = new Set(crates.slice(1).map((time, index) => time - crates[index]));
		assert.ok(crates.length > 2 && crates.length <= 31, "steps: "+crates.length);
		assert.equal(steps.size, 1, "all steps have the same size");
		assert.ok([...steps][0] < DAY);

		//-------------------------------------------
		// Weekdays
		const weekdays = await run("Group by Weekday");
		assert.deepEqual(weekdays.map(({ WEEKDAY }) => WEEKDAY.split(" ")[0]), ["1", "2", "3", "4", "5", "6", "7"]);
		assert.equal(new Set(weekdays.map(({ WEEKDAY }) => WEEKDAY.split(" ")[1])).size, 7);
		assert.equal(weekdays.reduce((sum, { COUNT }) => sum + COUNT, 0), 1000);
	});
});

/*****************************************************************************************************
 * The tab 'Charts': the steps of the time have to fit to the selected time frame.
 *****************************************************************************************************/
describe("example page: Charts", () => {

	//================================================================
	// Executes the example with a short and a long time frame. The size of the steps
	// is different, but there are never more than 200 of them.
	//================================================================
	it("auto interval: the steps fit to the selected time frame", async () => {
		const { editor, getExample, getRecords } = await open();
		const HOUR = 60 * 60 * 1000;
		const now = Date.now();
		await getRecords(() => getExample("Charts", "Auto Interval").click());

		for(const [hours, size] of [[1, 30 * 1000], [24 * 7, HOUR]]) {
			const records = await getRecords(() => editor.timeframePicker.choose({ earliest: now - hours * HOUR, latest: now }));
			assert.deepEqual(new Set(records.map(({ LIKES_TIRAMISU }) => LIKES_TIRAMISU)), new Set([true, false, "undecided"]));

			const crates = [...new Set(records.map(({ CRATE }) => CRATE))].sort((a, b) => a - b);
			assert.ok(crates.length > 2 && crates.length <= 200, "steps: "+crates.length);
			assert.equal(Math.min(...crates.slice(1).map((time, index) => time - crates[index])), size);
		}
	});
});

/*****************************************************************************************************
 * The tab 'Your Data': pasting, typing, uploading and dropping data, and restoring data that was
 * replaced.
 *****************************************************************************************************/
describe("example page: Your Data", () => {

	//================================================================
	// Pasting data replaces the query with a simple one, and shows the result
	// without any other click.
	//================================================================
	it("pasted CSV, JSON, XML and text is shown immediately", async () => {
		//-------------------------------------------
		// Formats that are detected
		const { editor, getRecords, getResult, pasteAll } = await open();

		assert.deepEqual(await getRecords(() => pasteAll("A,B\n1,x\n2,y")), [{ A: "1", B: "x" }, { A: "2", B: "y" }]);
		assert.equal(editor.getQuery(), "| source direct");
		assert.deepEqual(await getRecords(() => pasteAll('[{"A": 1}, {"A": 2}]')), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual((await getRecords(() => pasteAll("<a><b>text</b></a>"))).map(({ key, text }) => [key, text]), [["a", ""], ["a.b", "text"]]);

		//-------------------------------------------
		// Text without a known format
		const text = await getResult(() => pasteAll("just a text"));
		assert.deepEqual(text.payload[0].records, [{ result: "just a text" }]);
		assert.deepEqual(text.messages.map(({ type }) => type), ["WARNING", "INFO"]);
	});

	//================================================================
	// Spreadsheets copy their cells with tabs. The separator is detected and added
	// to the query.
	//================================================================
	it("pasted CSV with other separators, for example from a spreadsheet", async () => {
		const { editor, getRecords, pasteAll } = await open();
		for(const separator of [";", "\t", "|"]) {
			assert.deepEqual(await getRecords(() => pasteAll(["NAME", "PRICE"].join(separator)+"\n"+["Juno", "1,5"].join(separator)+"\n")), [{ NAME: "Juno", PRICE: "1,5" }], JSON.stringify(separator));
			assert.ok(editor.getQuery().includes("csvSeparator=\""+separator+"\""));
		}
	});

	//================================================================
	// If the user only changes a part of the data, the query stays as it is. The
	// next execution uses the changed data.
	//================================================================
	it("text that is pasted between other text or typed is used by the next execution", async () => {
		//-------------------------------------------
		// Paste text at the end of the data
		const { window, input, editor, getRecords, paste, evaluate } = await open();
		const query = editor.getQuery();
		const before = evaluate("lastResult");
		input.setSelectionRange(input.value.length, input.value.length);
		paste("\nGelato,Dessert,4,1000,2026-01-09");
		await new Promise(resolve => setTimeout(resolve, 100));
		assert.equal(evaluate("lastResult"), before, "it is not executed yet");
		assert.equal(editor.getQuery(), query);

		//-------------------------------------------
		// Execute the query
		assert.equal((await getRecords(() => { editor.execute(); }))[0].PRODUCT, "Gelato");

		//-------------------------------------------
		// Type new data
		input.value = "PRODUCT,PRICE,SOLD\nBread,2,3";
		input.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType: "insertText" }));
		assert.deepEqual(await getRecords(() => { editor.execute(); }), [{ PRODUCT: "Bread", PRICE: "2", SOLD: "3", REVENUE: 6 }]);
	});

	//================================================================
	// A query that was written by the user must not be lost. It is only replaced if
	// it does not use the data at all.
	//================================================================
	it("new data keeps a query that was written by the user, if it uses the data", async () => {
		//-------------------------------------------
		// Own query that uses the data
		const { editor, getRecords, pasteAll } = await open();
		editor.setQuery("| source direct | set OWN=true");
		assert.deepEqual(await getRecords(() => pasteAll("A,B\n1,2")), [{ A: "1", B: "2", OWN: true }]);
		assert.equal(editor.getQuery(), "| source direct | set OWN=true");

		//-------------------------------------------
		// Query that does not use the data
		editor.setQuery("| source random");
		assert.deepEqual(await getRecords(() => pasteAll("A,B\n3,4")), [{ A: "3", B: "4" }]);
	});

	//================================================================
	// The button has to open the window of the browser to choose a file.
	//================================================================
	it("the button 'Open File' opens the selection of a file", async () => {
		const { getElement } = await open();
		let count = 0;
		getElement("data-file").click = () => { count++; };
		getElement("data-open").click();
		assert.equal(count, 1);
	});

	//================================================================
	// Uploads files of every supported format. The field contains the text of the
	// file, and the result its records.
	//================================================================
	it("uploaded files are shown in the field and in the result", async () => {
		//-------------------------------------------
		// Files with their content and records
		const { input, getElement, getRecords, upload } = await open();
		const files = {
			  "data.csv": ["A,B\n1,2", [{ A: "1", B: "2" }]]
			, "excel.CSV": ["A;B\n1,5;2", [{ A: "1,5", B: "2" }]]
			, "data.json": ['{"A": {"B": 1}}', [{ A: { B: 1 } }]]
			, "data.jsonl": ['{"A": 1}\n{"A": 2}', [{ A: 1 }, { A: 2 }]]
			, "data.xml": ["<a>text</a>", [{ tag: "a", key: "a", text: "text", attributes: {} }]]
			, "notes.txt": ["one, two\nthree, four", [{ line: "one, two" }, { line: "three, four" }]]
		};

		//-------------------------------------------
		// Upload Files
		for(const [name, [content, records]] of Object.entries(files)) {
			assert.deepEqual(await getRecords(() => upload(content, name)), records, name);
			assert.equal(input.value, content);
			assert.equal(getElement("data-status").textContent, "Loaded: "+name);
		}
	});

	//================================================================
	// Not every program saves files as UTF-8. Letters like ü have to be right for
	// all common encodings.
	//================================================================
	it("uploaded files with other encodings", async () => {
		//-------------------------------------------
		// Files with the same text
		const { getRecords, upload } = await open();
		const text = "NAME,CITY\nJürg,Zürich";
		const files = {
			  "UTF-8": Buffer.from(text)
			, "UTF-8 with byte order mark": Buffer.from("\uFEFF"+text)
			, "UTF-16": Buffer.from("\uFEFF"+text, "utf16le")
			, "Windows-1252": Buffer.from(text, "latin1")
		};

		//-------------------------------------------
		// Upload Files
		for(const [name, bytes] of Object.entries(files)) {
			assert.deepEqual(await getRecords(() => upload(bytes, "data.csv")), [{ NAME: "Jürg", CITY: "Zürich" }], name);
		}
	});

	//================================================================
	// A file that cannot be used shows a message. The data in the field must not be
	// lost.
	//================================================================
	it("files that are not text or too large: message, the data stays", async () => {
		//-------------------------------------------
		// File that is not text
		const { input, window, getElement, upload, waitFor } = await open();
		const before = input.value;
		upload([0x50, 0x4B, 3, 4, 0, 0, 0, 8], "table.xlsx");
		await waitFor("message", () => /'table\.xlsx' does not contain text/.test(getElement("data-status").textContent));

		//-------------------------------------------
		// File that is too large
		const large = new window.File(["x"], "large.csv");
		Object.defineProperty(large, "size", { value: 21 * 1024 * 1024 });
		Object.defineProperty(getElement("data-file"), "files", { value: [large], configurable: true });
		getElement("data-file").dispatchEvent(new window.Event("change"));
		assert.match(getElement("data-status").textContent, /'large\.csv' is too large/);
		assert.equal(input.value, before);
	});

	//================================================================
	// Files can be dragged into the area with the data, which is highlighted as long
	// as the mouse is above it.
	//================================================================
	it("files can be dropped, the area is highlighted meanwhile", async () => {
		//-------------------------------------------
		// Drag a file over the area, and leave it
		const { document, window, input, getElement, getRecords, drag } = await open();
		const area = getElement("data");

		assert.equal(drag("dragover", input, "A").defaultPrevented, true);
		assert.ok(area.classList.contains("is-dragging"));
		area.dispatchEvent(new window.MouseEvent("dragleave", { bubbles: true, relatedTarget: input }));
		assert.ok(area.classList.contains("is-dragging"), "the mouse is still above the area");
		area.dispatchEvent(new window.MouseEvent("dragleave", { bubbles: true, relatedTarget: document.body }));
		assert.ok(!area.classList.contains("is-dragging"));

		//-------------------------------------------
		// Drop a file
		drag("dragover", input, "A");
		assert.deepEqual(await getRecords(() => assert.equal(drag("drop", input, "A,B\n5,6", "dropped.csv").defaultPrevented, true)), [{ A: "5", B: "6" }]);
		assert.ok(!area.classList.contains("is-dragging"));
		assert.equal(getElement("data-status").textContent, "Loaded: dropped.csv");

		//-------------------------------------------
		// Next to the area: the browser must not open the file instead of the page
		assert.equal(drag("drop", document.querySelector("header"), "X").defaultPrevented, true);

		//-------------------------------------------
		// Text can be dragged into the field as usual
		assert.equal(drag("dragover", input).defaultPrevented, false);
		assert.equal(drag("drop", input).defaultPrevented, false);
		assert.equal(input.value, "A,B\n5,6");
	});

	//================================================================
	// An example can replace the data in the field. If this data was from the user,
	// a button to restore it appears.
	//================================================================
	it("data of the user that is replaced by an example can be restored", async () => {
		//-------------------------------------------
		// Replace the data of an example
		const { input, getElement, getExample, getRecords, pasteAll } = await open();
		const restore = getElement("data-restore");

		await getRecords(() => getExample("Your Data", "JSON").click());
		assert.match(input.value, /"server": "alpha"/);
		assert.equal(restore.hidden, true, "the data of an example does not have to be restored");

		//-------------------------------------------
		// Replace the data of the user
		await getRecords(() => pasteAll("A,B\n1,2"));
		await getRecords(() => getExample("Your Data", "CSV").click());
		assert.match(input.value, /^PRODUCT/);
		assert.equal(restore.hidden, false);

		//-------------------------------------------
		// Restore the data
		assert.deepEqual(await getRecords(() => restore.click()), [{ A: "1", B: "2" }]);
		assert.equal(input.value, "A,B\n1,2");
		assert.equal(restore.hidden, true);
	});

	//================================================================
	// Only the examples of 'Your Data' have their own data. All others must leave
	// the data of the user as it is.
	//================================================================
	it("examples of other tabs do not change the data", async () => {
		const { input, getElement, getExample, getRecords, pasteAll } = await open();
		await getRecords(() => pasteAll("A,B\n1,2"));
		await getRecords(() => getExample("Sort and Filter", "keep").click());
		assert.equal(input.value, "A,B\n1,2");
		assert.deepEqual(await getRecords(() => getElement("data-show").click()), [{ A: "1", B: "2" }]);
	});

	//================================================================
	// Clears the data and executes the query without any. The data can be restored,
	// or new data can be pasted.
	//================================================================
	it("'Clear' empties the field, it can be restored", async () => {
		//-------------------------------------------
		// Clear the field
		const { document, input, getElement, getResult, getRecords, pasteAll, paste } = await open();
		await getRecords(() => pasteAll("A,B\n1,2"));
		getElement("data-clear").click();
		assert.equal(input.value, "");
		assert.equal(document.activeElement, input);
		assert.equal(getElement("data-restore").hidden, false);

		//-------------------------------------------
		// Show the empty data, then paste new data
		assert.match((await getResult(() => getElement("data-show").click())).messages[0].message, /There is no data/);
		assert.deepEqual(await getRecords(() => paste("C,D\n3,4")), [{ C: "3", D: "4" }]);
	});

	//================================================================
	// Data and even the name of a file can contain HTML. It must be shown as text
	// and must never be executed.
	//================================================================
	it("data is always shown as text", async () => {
		const { window, document, getRecords, upload } = await open();
		const evil = '<img src=x onerror="window.isHacked=true">';
		await getRecords(() => upload("A|B\n"+evil+"|2", evil+".csv"));
		assert.equal(document.querySelector("#editor tbody td").textContent, evil);
		assert.equal(document.querySelector("main img"), null);
		assert.equal(window.isHacked, undefined);
	});
});

/*****************************************************************************************************
 * The tab 'Debugging': the examples have to find the problems that they describe.
 *****************************************************************************************************/
describe("example page: Debugging", () => {

	//================================================================
	// A mistake in the query shows an error and a table with debug information. The
	// query works after the user has corrected the mistake.
	//================================================================
	it("error: shows the unknown command, and works after the correction", async () => {
		//-------------------------------------------
		// Query with the mistake
		const { editor, getTab, getExample, getResult } = await open();
		getTab("Debugging").click();
		const wrong = await getResult(() => getExample("Debugging", "Error: Typing Mistake").click());
		assert.match(wrong.messages[0].message, /Unknown command 'filtr'/);
		assert.equal(wrong.payload[0].records.find(({ KEY }) => KEY === "Query After Issue").VALUE, "filtr VALUE > 50");

		//-------------------------------------------
		// Corrected query
		const query = editor.getQuery();
		const corrected = await getResult(() => { editor.setQuery(query.replace("filtr ", "filter ")); return editor.execute(); });
		assert.equal(corrected.success, true);
		assert.ok(corrected.payload[0].records.every(({ VALUE }) => VALUE > 50));
	});

	//================================================================
	// The function shows its parameter and does not change the result. The command
	// shows a message for the two records with a problem.
	//================================================================
	it("messages: show values and problems in the data", async () => {
		const { getExample, getResult } = await open();
		const run = name => getResult(() => getExample("Debugging", name).click());

		const values = await run("message(): Show Values");
		assert.deepEqual(values.messages.map(({ message }) => message), ["780", "842.4", "992", "1071.36"]);
		assert.deepEqual(values.payload[0].records.map(({ TOTAL, WITH_TAX }) => [TOTAL, WITH_TAX]), [[780, 842], [992, 1071]]);

		const problems = await run("message: Show Problems in the Data");
		assert.deepEqual(problems.messages.map(({ message }) => message), ["Negative price: Espresso (-3.2)", "No price: Lasagna"]);
	});

	//================================================================
	// The records are random, therefore the steps are compared with each other.
	//================================================================
	it("steps: commands that are turned off, number of records and duration", async () => {
		//-------------------------------------------
		// Command that is turned off
		const { document, editor, getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Debugging", name).click());

		const unfiltered = await run("off: Turn Off Commands");
		assert.equal(unfiltered.length, 100);
		assert.deepEqual(Object.keys(unfiltered[0]), ["FIRSTNAME", "LOCATION", "VALUE"]);
		const query = editor.getQuery();
		const filtered = await getRecords(() => { editor.setQuery(query.replace("| off ", "| ")); return editor.execute(); });
		assert.ok(filtered.every(({ VALUE }) => VALUE > 90));

		//-------------------------------------------
		// Everything after the start of the comment is turned off
		const commented = await run("Comment /*");
		assert.deepEqual(commented.map(({ INDEX }) => INDEX), commented.map((record, index) => index * 5));
		assert.ok(commented.some(({ LIKES_TIRAMISU }) => LIKES_TIRAMISU !== true));

		//-------------------------------------------
		// Comment is moved down by one line, like with Alt + Down
		const section = editor.getQuery();
		const line = section.split("\n").indexOf("/*");
		editor.codeMirror.setCursor(line, 0);
		const moved = await getRecords(() => { editor.moveLines("down"); return editor.execute(); });
		assert.equal(editor.getQuery().split("\n").indexOf("/*"), line + 1);
		assert.ok(moved.length > 0 && moved.every(({ LIKES_TIRAMISU }) => LIKES_TIRAMISU === true));

		//-------------------------------------------
		// Number of records
		const [counts] = await run("Count Records after Every Step");
		assert.equal(counts.ALL, 1000);
		assert.ok(counts.ALL > counts.AFTER_VALUE && counts.AFTER_VALUE > counts.AFTER_TIRAMISU, JSON.stringify(counts));

		//-------------------------------------------
		// Duration in the titles
		await run("Execution Time");
		const titles = [...document.querySelectorAll("#editor .cfwq-title")].map(title => title.textContent.replace(/\d+\.\d{3}s/, "TIME"));
		assert.deepEqual(titles, ["Few Records (TIME)", "Many Records (TIME)"]);
	});

	//================================================================
	// Examples that find out what a value really is.
	//================================================================
	it("values: steps of a formula, types, missing values, invisible characters and names of fields", async () => {
		//-------------------------------------------
		// Steps of a formula
		const { getExample, getRecords } = await open();
		const run = name => getRecords(() => getExample("Debugging", name).click());

		const steps = await run("set: Show Values per Record");
		assert.deepEqual(steps.map(({ TEST_SPLIT, TEST_LENGTH, IS_COFFEE }) => [TEST_SPLIT, TEST_LENGTH, IS_COFFEE]), [
			[["dessert", "coffee", "cold"], 3, true], [["drink", "coffee", "hot"], 3, true], [["main", "warm"], 2, false]
		]);

		//-------------------------------------------
		// Types
		assert.deepEqual((await run("type(): Check the Type")).map(({ TYPE, PLUS_ONE }) => [TYPE, PLUS_ONE]), [
			["number", 43], ["string", 43], ["string", "42 CHF1"], ["boolean", "true1"], ["array", "[4,2]1"], ["object", "{\"a\":42}1"], ["null", 1]
		]);

		//-------------------------------------------
		// Missing values
		const missing = await run("Null, Undefined or Empty?");
		assert.deepEqual(missing.map(record => [record.NAME, record.IS_UNDEFINED, record.IS_NULL, record.IS_NULL_OR_EMPTY]), [
			["Text", false, false, false], ["Empty Text", false, false, true], ["Null", false, true, true], ["Undefined", true, false, false]
		]);
		const [nulls] = await run("countnulls: Find Missing Values");
		assert.deepEqual([nulls.RECORDS, nulls.FIRSTNAME], [500, 0]);
		assert.ok(nulls.LIKES_TIRAMISU > 0);

		//-------------------------------------------
		// Invisible characters
		const names = await run("Find Invisible Characters");
		assert.deepEqual(names.map(({ VISIBLE }) => VISIBLE), ["[Aurora]", "[Aurora  ]", "[  Aurora]", "[Aurora\t]"]);
		assert.deepEqual(names.map(({ LENGTH }) => LENGTH), [6, 8, 8, 7]);
		assert.deepEqual(names.map(({ IS_EQUAL }) => IS_EQUAL), [true, false, false, false]);
		assert.ok(names.every(({ IS_EQUAL_TRIMMED }) => IS_EQUAL_TRIMMED === true));

		//-------------------------------------------
		// Names of fields
		for(const { FIRSTNAME, FIELD, ALSO_FIELD, TEXT } of await run("literal(): Text or Field?")) {
			assert.deepEqual([FIELD, ALSO_FIELD, TEXT], [FIRSTNAME, FIRSTNAME, "FIRSTNAME"]);
		}
	});

	//================================================================
	// The words in the first line add one table each above the result of the query.
	//================================================================
	it("parser: shows the steps, parts and tokens of the query", async () => {
		const { editor, getExample, getResult } = await open();
		const { payload } = await getResult(() => getExample("Debugging", "Parser Details").click());
		const names = payload.map(({ metadata }) => metadata.name ?? "");
		assert.deepEqual(names.map(name => name.split(" ")[0]), ["[#TRACE]", "[#PARTS]", "[#TOKENS]", ""]);
		assert.deepEqual(payload[1].records.filter(({ partType }) => partType === "command").map(({ value }) => value), ["source", "keep", "set"]);
		assert.equal(payload[3].records.length, 5);

		const query = editor.getQuery();
		const single = await getResult(() => { editor.setQuery(query.replace("#TRACE #PARTS #TOKENS", "#PARTS")); return editor.execute(); });
		assert.equal(single.payload.length, 2);
	});
});
