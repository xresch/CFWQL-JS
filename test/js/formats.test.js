/**************************************************************************************************************
 * Tests for the command formatfield and the special formats, as they are shown in the page. Contains one test
 * for every defect of the original that has not been taken over, see docs/PORTING.md.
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

describe("formatfield", () => {

	it("link: target is used, default is a new tab without access to this page", () => {
		const url = "https://example.com/a?b=1&c=2";
		let link = format(url, ["link"]).querySelector("a");
		assert.equal(link.getAttribute("href"), url);
		assert.equal(link.target, "_blank");
		assert.match(link.rel, /noopener/);
		assert.match(link.textContent, /Open Link/);

		link = format(url, ["link", EVIL, "link", "fa-star", "self"]).querySelector("a");
		assert.equal(link.getAttribute("target"), null);
		assert.match(link.textContent, /<img src=x/);
		assert.equal(link.querySelector("img"), null);
		assert.equal(format(url, ["link", "A", "button", "", "mywindow"]).querySelector("a").target, "mywindow");
	});

	it("link: dangerous addresses are shown as text", () => {
		for(const url of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,<script>1</script>", "vbscript:x"]) {
			const span = format(url, ["link"]);
			assert.equal(span.querySelector("a"), null, url);
			assert.equal(span.textContent, url);
		}
		assert.ok(format("/relative/page", ["link"]).querySelector("a") !== null);
	});

	it("case: null means that the value is null, numbers and booleans are compared", () => {
		const cases = ["case", null, "cfw-gray", 5, "cfw-blue", true, "cfw-green", ["<10", "AND", ">7"], "cfw-yellow", "startsWith:ab", "cfw-red", [], "cfw-black"];
		assert.ok(hasClass(format(null, cases), "bg-cfw-gray"));
		assert.ok(hasClass(format(5, cases), "bg-cfw-blue"));
		assert.ok(hasClass(format(true, cases), "bg-cfw-green"));
		assert.ok(hasClass(format(8, cases), "bg-cfw-yellow"));
		assert.ok(hasClass(format("abc", cases), "bg-cfw-red"));
		assert.ok(hasClass(format(100, cases), "bg-cfw-black"));
		assert.equal(format(9, ["case", ["==9"], [["prefix", "<"], ["postfix", ">"]]]).textContent, "<9>");
		assert.ok(hasClass(format("a(", ["case", "~=[", "cfw-red", "contains:(", "cfw-blue"]), "bg-cfw-blue"), "invalid regular expressions never match");
	});

	it("percent: green and red have the default 0", () => {
		assert.ok(hasClass(format(5, ["percent"]), "bg-cfw-green"));
		assert.ok(hasClass(format(-5, ["percent"]), "bg-cfw-red"));
		assert.equal(text(5, ["percent"]), "+5.0 %");
		assert.equal(text("abc", ["percent"]), "abc");
		assert.equal(text(null, ["percent"]), "NULL");
	});

	it("number and align do not create global variables", () => {
		const span = format(1234567, ["number"], ["align", "center"]);
		assert.equal(span.textContent, "1'234'567");
		assert.ok(hasClass(span, "cfwq-center"));
		for(const name of ["lower", "greenThreshold", "redThreshold"]) { assert.equal(span.page.window[name], undefined); }
	});

	it("special: text that is not JSON is shown as it is", () => {
		assert.equal(format("{not json <b>", ["special"]).textContent, "{not json <b>");
		assert.equal(format('{"format": "link", "url": "https://a.test", "label": "<i>"}', ["special"]).querySelector("a").textContent, "<i>");
		assert.equal(format({ format: "link", url: "javascript:x", label: "L" }, ["special"]).querySelector("a"), null);
		assert.equal(format({ format: "css", value: { a: 1 }, style: "color: red" }, ["special"]).textContent, '{"a":1}');
	});

	it("separators: number of digits", () => {
		assert.equal(text(1234567.891, ["separators"]), "1'234'567.891");
		assert.equal(text(1234567, ["separators", ",", 4]), "123,4567");
		assert.equal(text(-1234, ["separators"]), "-1'234");
		assert.equal(text(1234.5, ["decimals", 2], ["separators"]), "1'234.50");
	});

	it("thousands: negative numbers are shortened too", () => {
		assert.equal(text(1234567, ["thousands"]), "1.2 M");
		assert.equal(text(-1234567, ["thousands"]), "-1.2 M");
		assert.equal(text(-2048000, ["thousands", true, 2, false]), "-2.05MB");
		assert.equal(text(0, ["thousands"]), "0.0 ");
	});

	it("list: keys and values are text, the padding has to be a size", () => {
		let span = format({ [EVIL]: EVIL, list: [1, { name: "n", value: EVIL }] }, ["list", "numbers", "30px"]);
		assert.equal(span.querySelectorAll("img, script").length, 0);
		assert.equal(span.querySelector("ol").style.paddingLeft, "30px");
		assert.equal(span.querySelectorAll("ol").length, 2);
		span = format([1, 2], ["list", "none", '1px" onclick="alert(1)']);
		assert.equal(span.querySelector("ul").style.paddingLeft, "20px");
	});

	it("boxplot: shows start, does not change the values", () => {
		const value = { format: "boxplot", epoch: true, values: { start: 1000, min: 2000, low: 3000, median: 4000, high: 5000, max: 6000, end: 7000 } };
		const page = createPage();
		page.CFWQuery.render(page.target, createResult([{ V: value }], { menu: false, fieldFormats: { V: [["special"]] } }));
		const { mock } = { mock: page.window };
		mock.setTimeout = callback => { callback(); return 1; };
		page.$(".cfwq-boxplot").trigger("mouseenter");
		const popover = page.document.querySelector(".cfwq-popover").textContent;
		assert.match(popover, /start:\s1970-01-01/);
		assert.match(popover, /end:\s1970-01-01/);
		assert.equal(value.values.start, 1000);
	});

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

	it("timestamp: in the time zone of the browser, other formats use moment", () => {
		const time = new Date(2024, 0, 31, 13, 5, 9).getTime();
		assert.equal(text(time, ["timestamp"]), "2024-01-31 13:05:09");
		assert.equal(text(time, ["date"]), "2024-01-31");
		assert.equal(text(time, ["timestamp", "DD.MM.YYYY"]), "31.01.2024");
	});
});

describe("default format", () => {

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

describe("formatquery, formatlink and nested results", () => {

	it("a button of formatquery opens a window with the result, data and parameters are the same", async () => {
		const page = createPage();
		new page.CFWQuery("| source empty records=1 | set A='x' | formatquery Q=[ 'Title', '| source direct | set P=param(p)' ]").execute();
		page.CFWQuery.render(page.target, createResult([{ Q: { format: "subquery", title: EVIL, label: "<b>", query: "| source empty records=1 | set ANSWER=42" } }], { menu: false, fieldFormats: { Q: [["special"]] } }));
		const button = page.target.querySelector("tbody button");
		assert.equal(button.textContent.trim(), "<b>");
		button.click();
		await new Promise(resolve => setTimeout(resolve, 150));
		const modal = page.document.querySelector(".cfwq-modal");
		assert.match(modal.querySelector("h3").textContent, /^<img/);
		assert.ok(modal.querySelector(".CodeMirror") !== null);
		assert.match(modal.querySelector(".cfwq-editor-results").textContent, /42/);
		assert.equal(modal.querySelectorAll("img").length, 0);
	});

	it("the default label of a button of formatquery is '+'", async () => {
		const getButtons = parameters => {
			const page = createPage();
			const query = "| source empty records=2 | set NAME='x' | formatquery "+parameters+" query=`| source empty records=1 | set ANSWER=42`";
			const result = new page.CFWQuery(query).execute(page.target);
			assert.equal(result.messages.length, 0);
			assert.deepEqual(page.errors, []);
			const buttons = [...page.target.querySelectorAll("tbody button")];
			assert.equal(buttons.length, 2);
			return { page, buttons, record: result.payload[0].records[0] };
		};

		// default: exactly one plus, also if the website uses Font Awesome
		const { page, buttons, record } = getButtons("");
		assert.equal(record.More.label, "+");
		for(const button of buttons) {
			assert.equal(button.textContent, "+");
			assert.equal(button.querySelector("i"), null);
			assert.equal(button.getAttribute("aria-label"), "Details");
		}
		buttons[0].click();
		await new Promise(resolve => setTimeout(resolve, 150));
		assert.match(page.document.querySelector(".cfwq-modal .cfwq-editor-results").textContent, /42/);

		// only an icon
		const [withIcon] = getButtons("icon='fa-filter'").buttons;
		assert.equal(withIcon.textContent.trim(), "+");
		assert.ok(withIcon.querySelector("i.fa-filter") !== null);

		// own labels replace the default
		const [withLabel] = getButtons("label='Show '+NAME").buttons;
		assert.equal(withLabel.textContent.trim(), "Show x");
		assert.ok(withLabel.querySelector("i.fa-plus-circle") !== null);
		assert.equal(withLabel.getAttribute("aria-label"), null);
	});

	it("without CodeMirror only the result is shown", () => {
		const page = createPage(["jQuery"]);
		page.CFWQuery.render(page.target, createResult([{ Q: { format: "subquery", query: "| source empty records=1 | set ANSWER=42" } }], { menu: false, fieldFormats: { Q: [["special"]] } }));
		page.target.querySelector("tbody button").click();
		assert.match(page.document.querySelector(".cfwq-modal").textContent, /42/);
	});

	it("a result can be shown in a cell of another one", () => {
		const page = createPage();
		const inner = createResult([{ INNER: EVIL }], { menu: false }).payload[0];
		page.CFWQuery.render(page.target, createResult([{ V: { format: "display", queryResults: inner, height: "50px" } }, { V: { format: "display", queryResults: { records: null } } }]
					, { menu: false, fieldFormats: { V: [["special"]] } }));
		assert.equal(page.target.querySelector("table table td").textContent, EVIL);
		assert.match(page.target.textContent, /NULL/);
	});
});
