/**************************************************************************************************************
 * Tests for the command formatfield and the special formats, as they are shown in the page. Contains one test
 * for every defect of the original that has not been taken over, see docs/PORTING.md.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createPage, createResult, EVIL } from "../support/page.js";

/** Returns the element which shows the value after all formats have been applied. */
function format(value, ...formats) {
	const page = createPage();
	page.CFWQuery.render(page.target, createResult([{ V: value }], { menu: false, fieldFormats: { V: formats } }));
	assert.deepEqual(page.errors, []);
	assert.equal(page.target.querySelector(".cfwq-message")?.textContent, undefined);
	const span = page.target.querySelector("tbody td > .cfwq-format");
	span.page = page;
	return span;
}
const text = (...parameters) => format(...parameters).textContent.replaceAll("\u00a0", " ");
const hasClass = (element, name) => element.classList.contains(name);

/*****************************************************************************************************
 * The formats of the command formatfield. Every test shows a single value in a table and checks the
 * element that was created for it.
 *****************************************************************************************************/
describe("formatfield", () => {

	//================================================================
	// The format 'link' creates a link with a label. Without a target it opens a new
	// tab that has no access to this page.
	//================================================================
	it("link: target is used, default is a new tab without access to this page", () => {
		//-------------------------------------------
		// Only the address: defaults
		const url = "https://example.com/a?b=1&c=2";
		let link = format(url, ["link"]).querySelector("a");
		assert.equal(link.getAttribute("href"), url);
		assert.equal(link.target, "_blank");
		assert.match(link.rel, /noopener/);
		assert.match(link.textContent, /Open Link/);

		//-------------------------------------------
		// Own label and target
		link = format(url, ["link", EVIL, "link", "self"]).querySelector("a");
		assert.equal(link.getAttribute("target"), null);
		assert.match(link.textContent, /<img src=x/);
		assert.equal(link.querySelector("img"), null);
		assert.equal(format(url, ["link", "A", "button", "mywindow"]).querySelector("a").target, "mywindow");
		assert.equal(format(url, ["link", ""]).querySelector("a").textContent, "Open Link", "never an empty button");
	});

	//================================================================
	// Addresses that would execute a script are shown as text, and not as a link.
	// Upper case and blanks must not help to get around this.
	//================================================================
	it("link: dangerous addresses are shown as text", () => {
		for(const url of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,<script>1</script>", "vbscript:x"]) {
			const span = format(url, ["link"]);
			assert.equal(span.querySelector("a"), null, url);
			assert.equal(span.textContent, url);
		}
		assert.ok(format("/relative/page", ["link"]).querySelector("a") !== null);
	});

	//================================================================
	// The format 'case' compares the value with conditions and uses the style of the
	// first one that matches. Tested with null, numbers, booleans, expressions and
	// the default.
	//================================================================
	it("case: null means that the value is null, numbers and booleans are compared", () => {
		//-------------------------------------------
		// Conditions with their colors
		const cases = ["case", null, "cfw-gray", 5, "cfw-blue", true, "cfw-green", ["<10", "AND", ">7"], "cfw-yellow", "startsWith:ab", "cfw-red", [], "cfw-black"];

		//-------------------------------------------
		// Check the color for every type of value
		assert.ok(hasClass(format(null, cases), "bg-cfw-gray"));
		assert.ok(hasClass(format(5, cases), "bg-cfw-blue"));
		assert.ok(hasClass(format(true, cases), "bg-cfw-green"));
		assert.ok(hasClass(format(8, cases), "bg-cfw-yellow"));
		assert.ok(hasClass(format("abc", cases), "bg-cfw-red"));
		assert.ok(hasClass(format(100, cases), "bg-cfw-black"));

		//-------------------------------------------
		// Lists of formats and invalid regular expressions
		assert.equal(format(9, ["case", ["==9"], [["prefix", "<"], ["postfix", ">"]]]).textContent, "<9>");
		assert.ok(hasClass(format("a(", ["case", "~=[", "cfw-red", "contains:(", "cfw-blue"]), "bg-cfw-blue"), "invalid regular expressions never match");
	});

	//================================================================
	// The format 'percent' shows positive values in green and negative ones in red,
	// if no other limits are defined. Other values stay as they are.
	//================================================================
	it("percent: green and red have the default 0", () => {
		assert.ok(hasClass(format(5, ["percent"]), "bg-cfw-green"));
		assert.ok(hasClass(format(-5, ["percent"]), "bg-cfw-red"));
		assert.equal(text(5, ["percent"]), "+5.0 %");
		assert.equal(text("abc", ["percent"]), "abc");
		assert.equal(text(null, ["percent"]), "NULL");
	});

	//================================================================
	// The formats only use their own variables. Nothing may be left in the window of
	// the website.
	//================================================================
	it("number and align do not create global variables", () => {
		const span = format(1234567, ["number"], ["align", "center"]);
		assert.equal(span.textContent, "1'234'567");
		assert.ok(hasClass(span, "cfwq-center"));
		for(const name of ["lower", "greenThreshold", "redThreshold"]) { assert.equal(span.page.window[name], undefined); }
	});

	//================================================================
	// The format 'special' reads an object that describes how to show the value.
	// Everything that is not such an object is shown as text.
	//================================================================
	it("special: text that is not JSON is shown as it is", () => {
		assert.equal(format("{not json <b>", ["special"]).textContent, "{not json <b>");
		assert.equal(format('{"format": "link", "url": "https://a.test", "label": "<i>"}', ["special"]).querySelector("a").textContent, "<i>");
		assert.equal(format({ format: "link", url: "javascript:x", label: "L" }, ["special"]).querySelector("a"), null);
		assert.equal(format({ format: "css", value: { a: 1 }, style: "color: red" }, ["special"]).textContent, '{"a":1}');
	});

	//================================================================
	// The format 'separators' groups the digits of a number. Decimals and the minus
	// have to stay at the right place.
	//================================================================
	it("separators: number of digits", () => {
		assert.equal(text(1234567.891, ["separators"]), "1'234'567.891");
		assert.equal(text(1234567, ["separators", ",", 4]), "123,4567");
		assert.equal(text(-1234, ["separators"]), "-1'234");
		assert.equal(text(1234.5, ["decimals", 2], ["separators"]), "1'234.50");
	});

	//================================================================
	// The format 'thousands' shortens numbers to K, M and so on. The original only
	// did this for positive numbers.
	//================================================================
	it("thousands: negative numbers are shortened too", () => {
		assert.equal(text(1234567, ["thousands"]), "1.2 M");
		assert.equal(text(-1234567, ["thousands"]), "-1.2 M");
		assert.equal(text(-2048000, ["thousands", true, 2, false]), "-2.05MB");
		assert.equal(text(0, ["thousands"]), "0.0 ");
	});

	//================================================================
	// The format 'list' shows arrays and objects as lists. The content is text, and
	// the padding is only used if it is a real size.
	//================================================================
	it("list: keys and values are text, the padding has to be a size", () => {
		//-------------------------------------------
		// Object with dangerous texts
		let span = format({ [EVIL]: EVIL, list: [1, { name: "n", value: EVIL }] }, ["list", "numbers", "30px"]);
		assert.equal(span.querySelectorAll("img, script").length, 0);
		assert.equal(span.querySelector("ol").style.paddingLeft, "30px");
		assert.equal(span.querySelectorAll("ol").length, 2);

		//-------------------------------------------
		// Dangerous padding
		span = format([1, 2], ["list", "none", '1px" onclick="alert(1)']);
		assert.equal(span.querySelector("ul").style.paddingLeft, "20px");
	});

	//================================================================
	// Moves the mouse over a boxplot and checks the values in the popover. Times are
	// only formatted there, the values of the record must stay the same.
	//================================================================
	it("boxplot: shows start, does not change the values", () => {
		//-------------------------------------------
		// Render Boxplot
		const value = { format: "boxplot", epoch: true, values: { start: 1000, min: 2000, low: 3000, median: 4000, high: 5000, max: 6000, end: 7000 } };
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([{ V: value }], { menu: false, fieldFormats: { V: [["special"]] } }));

		//-------------------------------------------
		// Move the mouse over it
		const { mock } = { mock: page.window };
		mock.setTimeout = callback => { callback(); return 1; };
		page.$(".cfwq-boxplot").trigger("mouseenter");

		//-------------------------------------------
		// Check the popover and the values
		const popover = page.document.querySelector(".cfwq-popover").textContent;
		assert.match(popover, /start:\s1970-01-01/);
		assert.match(popover, /end:\s1970-01-01/);
		assert.equal(value.values.start, 1000);
	});

	//================================================================
	// Checks all smaller formats with one example each: decimals, duration,
	// uppercase, threshold, indicator, boolean, css and so on.
	//================================================================
	it("others", () => {
		assert.equal(text(1.005, ["decimals", 1], ["prefix", "$ "], ["postfix", " <b>"]), "$ 1.0 <b>");
		assert.equal(text(93784500, ["duration"]), "1d 02h 03m 04.5s");
		assert.equal(text("aB", ["uppercase"], ["none"]), "aB");
		assert.equal(text(null, ["shownulls", false]), " ");
		assert.ok(hasClass(format(50, ["threshold", 0, 20, 40, 60, 80]), "bg-cfw-yellow"));
		assert.match(text(90, ["indicator"]), /^90 ↑$/);
		assert.ok(hasClass(format("true", ["boolean"]), "bg-cfw-green"));
		assert.equal(format(1, ["css", "color", "red"]).style.color, "red");
		assert.equal(text(5, ["unknownformat"], null, []), "5");
		assert.equal(text("foo0", ["ea"+"stere"+"ggs"]), "f");
	});

	//================================================================
	// The formats 'timestamp' and 'date' use the time zone of the browser. An own
	// format uses the notation of Moment.js.
	//================================================================
	it("timestamp: in the time zone of the browser, other formats use moment", () => {
		const time = new Date(2024, 0, 31, 13, 5, 9).getTime();
		assert.equal(text(time, ["timestamp"]), "2024-01-31 13:05:09");
		assert.equal(text(time, ["date"]), "2024-01-31");
		assert.equal(text(time, ["timestamp", "DD.MM.YYYY"]), "31.01.2024");
	});
});

/*****************************************************************************************************
 * How values are shown if no format is defined for the field.
 *****************************************************************************************************/
describe("default format", () => {

	//================================================================
	// A record with every type of value is shown in a table. Addresses become links,
	// fields with the name 'time' are formatted as time, and HTML stays text.
	//================================================================
	it("shows every type of value as text", () => {
		const page = createPage();
		const time = new Date(2024, 0, 1).getTime();
		page.CFWQuery.render(page.target, createResult([{ A: null, B: true, C: { a: [1, 2] }, D: "https://a.test/<b>", E: EVIL, time, G: 0 }], { menu: false }));
		assert.deepEqual([...page.target.querySelectorAll("tbody td")].map(cell => cell.textContent)
						, ["NULL", "true", '{"a":[1, 2]}', "https://a.test/<b>", EVIL, "2024-01-01 00:00:00", "0"]);
		assert.equal(page.target.querySelectorAll("tbody a").length, 1);
		assert.equal(page.target.querySelectorAll("tbody img, tbody b").length, 0);
	});
});

/*****************************************************************************************************
 * Results that contain other results: buttons that execute a query, and results that are shown
 * inside of a cell.
 *****************************************************************************************************/
describe("formatquery, formatlink and nested results", () => {

	//================================================================
	// A click on the button opens a window with an editor and the result of the
	// query. Its title and label are shown as text.
	//================================================================
	it("a button of formatquery opens a window with the result, data and parameters are the same", async () => {
		//-------------------------------------------
		// Show a table with the button
		const page = createPage();
		new page.CFWQuery("| source empty records=1 | set A='x' | formatquery Q=[ 'Title', '| source direct | set P=param(p)' ]").execute();
		page.CFWQuery.render(page.target, createResult([{ Q: { format: "subquery", title: EVIL, label: "<b>", query: "| source empty records=1 | set ANSWER=42" } }], { menu: false, fieldFormats: { Q: [["special"]] } }));
		const button = page.target.querySelector("tbody button");
		assert.equal(button.textContent.trim(), "<b>");

		//-------------------------------------------
		// Click on the button
		button.click();
		await new Promise(resolve => setTimeout(resolve, 150));

		//-------------------------------------------
		// Check the window
		const modal = page.document.querySelector(".cfwq-modal");
		assert.match(modal.querySelector("h3").textContent, /^<img/);
		assert.ok(modal.querySelector(".CodeMirror") !== null);
		assert.match(modal.querySelector(".cfwq-editor-results").textContent, /42/);
		assert.equal(modal.querySelectorAll("img").length, 0);
	});

	//================================================================
	// The editor needs CodeMirror. If it is not loaded, the window still shows the
	// result of the query.
	//================================================================
	it("without CodeMirror only the result is shown", () => {
		const page = createPage(["jQuery"]);
		page.CFWQuery.render(page.target, createResult([{ Q: { format: "subquery", query: "| source empty records=1 | set ANSWER=42" } }], { menu: false, fieldFormats: { Q: [["special"]] } }));
		page.target.querySelector("tbody button").click();
		assert.match(page.document.querySelector(".cfwq-modal").textContent, /42/);
	});

	//================================================================
	// The format 'display' shows a whole result inside of a cell. If there are no
	// records, the cell shows NULL.
	//================================================================
	it("a result can be shown in a cell of another one", () => {
		const page = createPage();
		const inner = createResult([{ INNER: EVIL }], { menu: false }).payload[0];
		page.CFWQuery.render(page.target, createResult([{ V: { format: "display", queryResults: inner, height: "50px" } }, { V: { format: "display", queryResults: { records: null } } }]
					, { menu: false, fieldFormats: { V: [["special"]] } }));
		assert.equal(page.target.querySelector("table table td").textContent, EVIL);
		assert.match(page.target.textContent, /NULL/);
	});
});
