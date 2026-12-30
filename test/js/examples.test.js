/**************************************************************************************************************
 * Tests for the example page index.html: the tabs, all example queries and the tab "Your Data".
 *
 * The examples of the tab "Web" need the internet, they are executed by scripts/test-browser-examples.mjs.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { openExamplePage } from "../support/page.js";

/** Name of the tab, and the commands that need at least one example. */
const TABS = {
	  "Your Data": ["source direct"]
	, "Display": ["display", "displayfields"]
	, "Charts": ["chart", "chartfields"]
	, "Format": ["formatfield", "formatboxplot", "formatcss", "formatlink", "formatquery"]
	, "Sort and Filter": ["filter", "sort", "hide", "keep", "move", "remove", "rename", "unhide"]
	, "Stats": ["stats", "statsmatrix", "aggregate", "crates", "topN"]
	, "Compare": ["resultcompare"]
	, "Web": ["source web"]
	, "Multi Queries & Results": ["resultcompare", "resultconcat", "resultcopy", "resultjoin", "resultremove"]
	, "Data Analytics & Finance": ["bollbands", "changepoint", "crates", "decompose", "forwardfill", "index", "movavg", "movdiff", "movoutlier"
									, "movstdev", "outlier", "percentiles", "psar", "resultcompare", "rsi", "score"]
};
const NAMES = Object.keys(TABS);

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

//#############################################################################################################
// Tabs
//#############################################################################################################
describe("example page: tabs", () => {

	it("all tabs are displayed, 'Your Data' is the first and selected one", async () => {
		const { getTabs, getPage, getElement, errors } = await open();
		assert.deepEqual(getTabs().map(tab => tab.textContent), NAMES);
		assert.deepEqual(getTabs().map(tab => tab.getAttribute("aria-selected")), NAMES.map(name => String(name === "Your Data")));
		assert.deepEqual(getTabs().map(tab => getPage(tab).hidden), NAMES.map(name => name !== "Your Data"));
		assert.equal(getElement("editor-page").hidden, false);
		assert.deepEqual(errors, []);
	});

	it("starts with example data in the field, an example query in the editor and its result", async () => {
		const { input, editor, evaluate, document, getExample } = await open();
		assert.match(input.value, /^PRODUCT,CATEGORY,PRICE,SOLD,DATE\nTiramisu,/);
		assert.match(editor.getQuery(), /\| source direct\n/);
		assert.equal(getExample("Your Data", "CSV").getAttribute("aria-pressed"), "true");

		const result = plain(evaluate("lastResult"));
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records.map(({ PRODUCT, REVENUE }) => [PRODUCT, REVENUE])[0], ["Pizza, Margherita", 1775]);
		assert.equal(document.querySelectorAll("#editor .cfwq-editor-results tbody tr").length, 8);
	});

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

	it("the tabs of the page and the tabs of the examples do not influence each other", async () => {
		const { getElement, getTab, getPage } = await open();
		getTab("Charts").click();
		getElement("tab-api").click();
		assert.equal(getElement("editor-page").hidden, true);
		assert.equal(getElement("api-page").hidden, false);
		getElement("tab-editor").click();
		assert.equal(getElement("editor-page").hidden, false);
		assert.equal(getPage(getTab("Charts")).hidden, false);
		assert.equal(getPage(getTab("Your Data")).hidden, true);
	});

	it("a click on an example loads the query into the editor, executes it and marks the button", async () => {
		const { document, editor, getTab, getExample, getResult } = await open();
		getTab("Stats").click();
		const button = getExample("Stats", "stats: All Records");
		const result = await getResult(() => button.click());
		assert.match(editor.getQuery(), /\| stats\n\tRECORDS = count\(\)/);
		assert.equal(result.payload[0].records[0].RECORDS, 1000);
		assert.match(document.querySelector("#editor .cfwq-editor-results").textContent, /1000/);
		assert.deepEqual([...document.querySelectorAll(".samples [aria-pressed=true]")], [button]);
	});

	it("'Try it' of the manual opens the editor", async () => {
		const { getElement, document, editor, getResult } = await open();
		getElement("tab-manual").click();
		[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === "keep").click();
		await getResult(() => document.querySelector("#manual .cfwq-try").click());
		assert.equal(getElement("editor-page").hidden, false);
		assert.match(editor.getQuery(), /\| keep INDEX, TIME, FIRSTNAME/);
		assert.equal(document.querySelectorAll(".samples [aria-pressed=true]").length, 0);
	});

	it("the tab 'Get From Github' lists the repositories", async () => {
		const { getElement, document } = await open();
		const tab = [...document.querySelectorAll(".navigation [role=tab]")].find(({ textContent }) => textContent === "Get From Github");
		tab.click();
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

//#############################################################################################################
// Examples
//#############################################################################################################
describe("example page: queries", () => {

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

	for(const name of NAMES.filter(tab => tab !== "Web")) {
		it("all examples return records without any message: "+name, async () => {
			const { document, errors, getTab, getButtons, getResult } = await open();
			getTab(name).click();
			for(const button of getButtons(getTab(name))) {
				const title = name+" / "+button.textContent;
				const { success, messages, payload } = await getResult(() => button.click());
				assert.equal(success, true, title);
				assert.deepEqual(messages, [], title);
				assert.ok(payload.length > 0 && payload.every(({ records }) => records.length > 0), title+": there is an empty result");
				assert.equal(document.querySelectorAll("#editor .cfwq-message").length, 0, title+": message while rendering");
			}
			assert.deepEqual(errors, []);
		});
	}

	it("the examples of 'Web' only use https, and never the data of the user", () => {
		const { examples } = openExamplePage().evaluate("EXAMPLE_TABS").find(({ name }) => name === "Web");
		for(const { name, query } of examples) {
			const addresses = [...query.matchAll(/url\s*=\s*"([^"]+)"/g)].map(match => match[1]);
			assert.ok(addresses.length > 0 && addresses.every(address => address.startsWith("https://")), name);
			assert.doesNotMatch(query, /source direct/, name);
		}
	});
});

//#############################################################################################################
// Your Data
//#############################################################################################################
describe("example page: Your Data", () => {

	it("pasted CSV, JSON, XML and text is shown immediately", async () => {
		const { editor, getRecords, getResult, pasteAll } = await open();

		assert.deepEqual(await getRecords(() => pasteAll("A,B\n1,x\n2,y")), [{ A: "1", B: "x" }, { A: "2", B: "y" }]);
		assert.equal(editor.getQuery(), "| source direct");
		assert.deepEqual(await getRecords(() => pasteAll('[{"A": 1}, {"A": 2}]')), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual((await getRecords(() => pasteAll("<a><b>text</b></a>"))).map(({ key, text }) => [key, text]), [["a", ""], ["a.b", "text"]]);

		const text = await getResult(() => pasteAll("just a text"));
		assert.deepEqual(text.payload[0].records, [{ result: "just a text" }]);
		assert.deepEqual(text.messages.map(({ type }) => type), ["WARNING", "INFO"]);
	});

	it("pasted CSV with other separators, for example from a spreadsheet", async () => {
		const { editor, getRecords, pasteAll } = await open();
		for(const separator of [";", "\t", "|"]) {
			assert.deepEqual(await getRecords(() => pasteAll(["NAME", "PRICE"].join(separator)+"\n"+["Juno", "1,5"].join(separator)+"\n")), [{ NAME: "Juno", PRICE: "1,5" }], JSON.stringify(separator));
			assert.ok(editor.getQuery().includes("csvSeparator=\""+separator+"\""));
		}
	});

	it("text that is pasted between other text or typed is used by the next execution", async () => {
		const { window, input, editor, getRecords, paste, evaluate } = await open();
		const query = editor.getQuery();
		const before = evaluate("lastResult");
		input.setSelectionRange(input.value.length, input.value.length);
		paste("\nGelato,Dessert,4,1000,2026-01-09");
		await new Promise(resolve => setTimeout(resolve, 100));
		assert.equal(evaluate("lastResult"), before, "it is not executed yet");
		assert.equal(editor.getQuery(), query);
		assert.equal((await getRecords(() => { editor.execute(); }))[0].PRODUCT, "Gelato");

		input.value = "PRODUCT,PRICE,SOLD\nBread,2,3";
		input.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType: "insertText" }));
		assert.deepEqual(await getRecords(() => { editor.execute(); }), [{ PRODUCT: "Bread", PRICE: "2", SOLD: "3", REVENUE: 6 }]);
	});

	it("new data keeps a query that was written by the user, if it uses the data", async () => {
		const { editor, getRecords, pasteAll } = await open();
		editor.setQuery("| source direct | set OWN=true");
		assert.deepEqual(await getRecords(() => pasteAll("A,B\n1,2")), [{ A: "1", B: "2", OWN: true }]);
		assert.equal(editor.getQuery(), "| source direct | set OWN=true");

		editor.setQuery("| source random");
		assert.deepEqual(await getRecords(() => pasteAll("A,B\n3,4")), [{ A: "3", B: "4" }]);
	});

	it("the button 'Open File' opens the selection of a file", async () => {
		const { getElement } = await open();
		let count = 0;
		getElement("data-file").click = () => { count++; };
		getElement("data-open").click();
		assert.equal(count, 1);
	});

	it("uploaded files are shown in the field and in the result", async () => {
		const { input, getElement, getRecords, upload } = await open();
		const files = {
			  "data.csv": ["A,B\n1,2", [{ A: "1", B: "2" }]]
			, "excel.CSV": ["A;B\n1,5;2", [{ A: "1,5", B: "2" }]]
			, "data.json": ['{"A": {"B": 1}}', [{ A: { B: 1 } }]]
			, "data.jsonl": ['{"A": 1}\n{"A": 2}', [{ A: 1 }, { A: 2 }]]
			, "data.xml": ["<a>text</a>", [{ tag: "a", key: "a", text: "text", attributes: {} }]]
			, "notes.txt": ["one, two\nthree, four", [{ line: "one, two" }, { line: "three, four" }]]
		};
		for(const [name, [content, records]] of Object.entries(files)) {
			assert.deepEqual(await getRecords(() => upload(content, name)), records, name);
			assert.equal(input.value, content);
			assert.equal(getElement("data-status").textContent, "Loaded: "+name);
		}
	});

	it("uploaded files with other encodings", async () => {
		const { getRecords, upload } = await open();
		const text = "NAME,CITY\nJürg,Zürich";
		const files = {
			  "UTF-8": Buffer.from(text)
			, "UTF-8 with byte order mark": Buffer.from("\uFEFF"+text)
			, "UTF-16": Buffer.from("\uFEFF"+text, "utf16le")
			, "Windows-1252": Buffer.from(text, "latin1")
		};
		for(const [name, bytes] of Object.entries(files)) {
			assert.deepEqual(await getRecords(() => upload(bytes, "data.csv")), [{ NAME: "Jürg", CITY: "Zürich" }], name);
		}
	});

	it("files that are not text or too large: message, the data stays", async () => {
		const { input, window, getElement, upload, waitFor } = await open();
		const before = input.value;
		upload([0x50, 0x4B, 3, 4, 0, 0, 0, 8], "table.xlsx");
		await waitFor("message", () => /'table\.xlsx' does not contain text/.test(getElement("data-status").textContent));

		const large = new window.File(["x"], "large.csv");
		Object.defineProperty(large, "size", { value: 21 * 1024 * 1024 });
		Object.defineProperty(getElement("data-file"), "files", { value: [large], configurable: true });
		getElement("data-file").dispatchEvent(new window.Event("change"));
		assert.match(getElement("data-status").textContent, /'large\.csv' is too large/);
		assert.equal(input.value, before);
	});

	it("files can be dropped, the area is highlighted meanwhile", async () => {
		const { document, window, input, getElement, getRecords, drag } = await open();
		const area = getElement("data");

		assert.equal(drag("dragover", input, "A").defaultPrevented, true);
		assert.ok(area.classList.contains("is-dragging"));
		area.dispatchEvent(new window.MouseEvent("dragleave", { bubbles: true, relatedTarget: input }));
		assert.ok(area.classList.contains("is-dragging"), "the mouse is still above the area");
		area.dispatchEvent(new window.MouseEvent("dragleave", { bubbles: true, relatedTarget: document.body }));
		assert.ok(!area.classList.contains("is-dragging"));

		drag("dragover", input, "A");
		assert.deepEqual(await getRecords(() => assert.equal(drag("drop", input, "A,B\n5,6", "dropped.csv").defaultPrevented, true)), [{ A: "5", B: "6" }]);
		assert.ok(!area.classList.contains("is-dragging"));
		assert.equal(getElement("data-status").textContent, "Loaded: dropped.csv");

		// next to the area: the browser must not open the file instead of the page
		assert.equal(drag("drop", document.querySelector("header"), "X").defaultPrevented, true);
		// text can be dragged into the field as usual
		assert.equal(drag("dragover", input).defaultPrevented, false);
		assert.equal(drag("drop", input).defaultPrevented, false);
		assert.equal(input.value, "A,B\n5,6");
	});

	it("data of the user that is replaced by an example can be restored", async () => {
		const { input, getElement, getExample, getRecords, pasteAll } = await open();
		const restore = getElement("data-restore");

		await getRecords(() => getExample("Your Data", "JSON").click());
		assert.match(input.value, /"server": "alpha"/);
		assert.equal(restore.hidden, true, "the data of an example does not have to be restored");

		await getRecords(() => pasteAll("A,B\n1,2"));
		await getRecords(() => getExample("Your Data", "CSV").click());
		assert.match(input.value, /^PRODUCT/);
		assert.equal(restore.hidden, false);
		assert.deepEqual(await getRecords(() => restore.click()), [{ A: "1", B: "2" }]);
		assert.equal(input.value, "A,B\n1,2");
		assert.equal(restore.hidden, true);
	});

	it("examples of other tabs do not change the data", async () => {
		const { input, getElement, getExample, getRecords, pasteAll } = await open();
		await getRecords(() => pasteAll("A,B\n1,2"));
		await getRecords(() => getExample("Sort and Filter", "keep").click());
		assert.equal(input.value, "A,B\n1,2");
		assert.deepEqual(await getRecords(() => getElement("data-show").click()), [{ A: "1", B: "2" }]);
	});

	it("'Clear' empties the field, it can be restored", async () => {
		const { document, input, getElement, getResult, getRecords, pasteAll, paste } = await open();
		await getRecords(() => pasteAll("A,B\n1,2"));
		getElement("data-clear").click();
		assert.equal(input.value, "");
		assert.equal(document.activeElement, input);
		assert.equal(getElement("data-restore").hidden, false);
		assert.match((await getResult(() => getElement("data-show").click())).messages[0].message, /There is no data/);
		assert.deepEqual(await getRecords(() => paste("C,D\n3,4")), [{ C: "3", D: "4" }]);
	});

	it("data is always shown as text", async () => {
		const { window, document, getRecords, upload } = await open();
		const evil = '<img src=x onerror="window.isHacked=true">';
		await getRecords(() => upload("A|B\n"+evil+"|2", evil+".csv"));
		assert.equal(document.querySelector("#editor tbody td").textContent, evil);
		assert.equal(document.querySelector("main img"), null);
		assert.equal(window.isHacked, undefined);
	});
});
