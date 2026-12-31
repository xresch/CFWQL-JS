/**************************************************************************************************************
 * Tests for the public class CFWQuery: the examples of the specification, source direct, parameters, time
 * frame, executeAsync() and the hooks.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, describe, it } from "node:test";
import vm from "node:vm";
import { CFWQuery } from "../support/cfwquery.js";
import { createPage } from "../support/page.js";

const PEOPLE = [
	{"FIRSTNAME":"Juno","LASTNAME":"Jakobsson","VALUE":29,"INDEX":0}
	,{"FIRSTNAME":"Uranus","LASTNAME":"Bergqvist","VALUE":20,"INDEX":1}
	,{"FIRSTNAME":"Venus","LASTNAME":"Bergqvist","VALUE":46,"INDEX":2}
	,{"FIRSTNAME":"Minerva","LASTNAME":"Gustafsson","VALUE":68,"INDEX":3}
	,{"FIRSTNAME":"Pan","LASTNAME":"Jansson","VALUE":68,"INDEX":4}
];

/** Executes the query, there must not be any messages. */
function getRecords(query) {
	const result = (typeof query === "string" ? new CFWQuery(query) : query).execute();
	assert.deepEqual(result.messages, []);
	assert.equal(result.success, true);
	return result.payload[0].records;
}
const getRecord = query => getRecords(query)[0];

//#############################################################################################################
// Examples of the specification
//#############################################################################################################
describe("examples of the specification", () => {

	it("basic call", () => {
		const result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute();
		assert.equal(result.success, true);
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records, [{ part: "This is my text" }]);
		assert.equal(result.payload[0].displaySettings.as, "table");
	});

	it("basic call with rendering: jQuery object, DOM element and selector", () => {
		const page = createPage();
		for(const target of [page.$("div"), page.target, "#target"]) {
			page.target.textContent = "";
			const result = new page.CFWQuery("| source text data = 'This is my text' | display as=table").execute(target);
			assert.equal(result.payload[0].resultCount, 1);
			assert.equal(page.target.querySelector("tbody td").textContent, "This is my text");
		}
	});

	it("manual rendering", () => {
		const page = createPage();
		const result = new page.CFWQuery("| source text data = 'This is my text' | display as=table").execute();
		assert.equal(page.target.children.length, 0);
		result.payload[0].records.push({ part: "added by the developer" });
		page.CFWQuery.render(page.$("div"), result);
		assert.deepEqual([...page.target.querySelectorAll("tbody td")].map(cell => cell.textContent), ["This is my text", "added by the developer"]);
	});

	it("array input and parameters", () => {
		const result = new CFWQuery("| source direct | filter FIRSTNAME == param('filterName') | display as=param('displayAs')")
			.data(PEOPLE)
			.param("filterName","Minerva")
			.param("displayAs", "table")
			.execute();
		assert.deepEqual(result.payload[0].records, [PEOPLE[3]]);
		assert.equal(result.payload[0].displaySettings.as, "table");
		assert.deepEqual(result.messages, []);
	});

	it("structure of the result", () => {
		const result = new CFWQuery(`
| meta
	myMetaInfo = "metaInfo"
| globals
	myGlobal = "globalsInfo"
| source random records = 10
| keep FIRSTNAME LASTNAME VALUE
| message
	mode='all'
	separator=" --- "
	[(VALUE > 60), "ERROR", "Value is: "+VALUE]
	[(VALUE > 50), "WARNING", "Value is: "+VALUE]
	[(VALUE > 40), "INFO", "Value is: "+VALUE]
	[(VALUE > 0), "SUCCESS", "Value is: "+VALUE]
| formatfield
	FIRSTNAME  = ['align', "center"]
	LASTNAME = ['css', "font-weight", "bold"]
| formatrecord
	[true, "cfw-green"]
| display as=table`).execute();

		assert.deepEqual(Object.keys(result), ["success", "messages", "payload"]);
		assert.equal(result.success, true);
		assert.equal(result.payload.length, 1);

		const [payload] = result.payload;
		assert.deepEqual(Object.keys(payload), ["globals", "metadata", "displaySettings", "detectedFields", "execTimeMillis", "records", "resultCount"]);
		assert.deepEqual(payload.globals, { myGlobal: "globalsInfo" });
		assert.deepEqual(payload.metadata, { myMetaInfo: "metaInfo" });
		assert.deepEqual(payload.displaySettings, {
			  fieldFormats: { FIRSTNAME: [["align","center"]], LASTNAME: [["css","font-weight","bold"]] }
			, bgstylefield: "_bgcolor", textstylefield: "_textcolor", as: "table" });
		assert.deepEqual(payload.detectedFields, ["FIRSTNAME", "LASTNAME", "VALUE"]);
		assert.equal(payload.resultCount, 10);
		assert.equal(typeof payload.execTimeMillis, "number");
		for(const record of payload.records) {
			assert.deepEqual(Object.keys(record), ["FIRSTNAME", "LASTNAME", "VALUE", "_bgcolor", "_textcolor"]);
			assert.equal(record._bgcolor, "cfw-green");
			assert.equal(record._textcolor, "white");
		}

		// every value is in exactly one message
		const values = result.messages.flatMap(({ message }) => message.split(" --- ").map(text => Number(text.replace("Value is: ", ""))));
		assert.deepEqual(values.sort((a, b) => a - b), payload.records.map(record => record.VALUE).filter(value => value > 0).sort((a, b) => a - b));
		assert.ok(result.messages.every(({ type }) => ["INFO", "SUCCESS", "WARNING", "ERROR"].includes(type)));
		assert.deepEqual(JSON.parse(JSON.stringify(result)), result, "the result only contains JSON");
	});
});

//#############################################################################################################
// Source direct
//#############################################################################################################
describe("source direct", () => {

	it("array, single object, empty array", () => {
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data(PEOPLE)), PEOPLE);
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data({ A: 1 })), [{ A: 1 }]);
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data([])), []);
	});

	it("keeps the types of all values", () => {
		const record = { text: "x", empty: "", integer: 5, decimal: 1.5, negative: -3, small: 1e-7, big: 9007199254740991, yes: true, no: false, nothing: null, list: [1, "a", [null]], object: { a: { b: 1 } } };
		assert.deepEqual(getRecord(new CFWQuery("| source direct").data([record])), record);
	});

	it("values that do not exist in JSON", () => {
		const record = getRecord(new CFWQuery("| source direct").data([{ date: new Date(1000), missing: undefined, func: () => 1, nan: NaN, infinity: Infinity, bigint: 10n }]));
		assert.deepEqual(record, { date: 1000, nan: null, infinity: null, bigint: 10 });
	});

	it("never changes the data", () => {
		const data = [{ A: 1, SUB: { B: 2 } }];
		const copy = structuredClone(data);
		assert.deepEqual(getRecord(new CFWQuery("| source direct | set A=99 SUB.B=99 NEW=1").data(data)), { A: 99, SUB: { B: 99 }, NEW: 1 });
		assert.deepEqual(data, copy);
	});

	it("can be used multiple times", () => {
		const result = new CFWQuery("| source direct | source direct ; | source direct | top 1").data(PEOPLE).execute();
		assert.deepEqual(result.payload.map(payload => payload.records.length), [10, 1]);
	});

	it("subquery() can use the data", () => {
		assert.equal(getRecord(new CFWQuery("| source empty | set COUNT=subquery('| source direct | stats COUNT=count() | keep COUNT')").data(PEOPLE)).COUNT, 5);
	});

	it("warnings: no data, values that are not objects", () => {
		const nothing = new CFWQuery("| source direct").execute();
		assert.equal(nothing.payload[0].records.length, 0);
		assert.equal(nothing.messages[0].type, "WARNING");
		assert.match(nothing.messages[0].message, /There is no data/);

		const mixed = new CFWQuery("| source direct").data([1, "x", null, { A: 1 }]).execute();
		assert.deepEqual(mixed.payload[0].records, [{ A: 1 }]);
		assert.match(mixed.messages[0].message, /3 value\(s\) have been ignored/);
	});

	it("limit", () => {
		const result = new CFWQuery("| source direct limit=2").data(PEOPLE).execute();
		assert.deepEqual(result.payload[0].records.map(record => record.FIRSTNAME), ["Juno", "Uranus"]);
	});

	it("filters by time", () => {
		const data = [{ T: 1000 }, { T: 2000 }, { T: 3000 }];
		assert.deepEqual(getRecords(new CFWQuery("| source direct timefield=T | keep T").data(data).timeframe({ earliest: 1500, latest: 2500 })), [{ T: 2000 }]);

		const texts = [{ T: "2026-02-02 10:00" }, { T: "2026-04-02 10:00" }];
		const query = new CFWQuery("| source direct timefield=T timeformat='yyyy-MM-dd HH:mm' | keep T").data(texts)
				.timeframe({ earliest: new Date("2026-02-01T00:00:00Z"), latest: new Date("2026-03-01T00:00:00Z") });
		assert.deepEqual(getRecords(query), [{ T: "2026-02-02 10:00" }]);
	});

	it("data of one query is not visible for another one", () => {
		new CFWQuery("| source direct").data(PEOPLE).execute();
		assert.equal(new CFWQuery("| source direct").execute().payload[0].records.length, 0);
	});

	it("cyclic data: error message", () => {
		const data = { A: 1 };
		data.self = data;
		const result = new CFWQuery("| source direct").data(data).execute();
		assert.equal(result.success, false);
		assert.match(result.messages[0].message, /cyclic/);
	});
});

//#############################################################################################################
// Source direct: parameter as
//#############################################################################################################
describe("source direct: parameter as", () => {

	const AS_OPTIONS = ["auto","csv","html","htmltables","htmltree","http","json","jsonlines","lines","plain","xml","xmltree"];
	const CSV = 'NAME,VALUE\nJuno,29\n"Pan, the second",68';
	const CSV_RECORDS = [{ NAME: "Juno", VALUE: "29" }, { NAME: "Pan, the second", VALUE: "68" }];
	const XML = '<?xml version="1.0"?><people><person id="1">Aurora</person><person id="2">Hera</person></people>';
	const XML_RECORDS = [
		  { tag: "people", key: "people", text: "", attributes: {} }
		, { tag: "person", key: "people.person[0]", text: "Aurora", attributes: { id: "1" } }
		, { tag: "person", key: "people.person[1]", text: "Hera", attributes: { id: "2" } }
	];
	const HTML = "<html><head></head><body><h1>Hello</h1><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><br></body></html>";

	/** Executes in a page, XML and HTML need the parser of the browser. */
	const run = (data, parameters = "") => {
		const result = new (createPage([]).CFWQuery)("| source direct "+parameters).data(data).execute();
		// objects of the page have other prototypes than the ones of the test
		return JSON.parse(JSON.stringify(result));
	};
	const parse = (data, parameters) => {
		const result = run(data, parameters);
		assert.deepEqual(result.messages, []);
		assert.equal(result.success, true);
		return result.payload[0].records;
	};
	const assertFallback = (data, parameters) => {
		const { success, messages, payload } = run(data, parameters);
		assert.equal(success, true);
		assert.deepEqual(payload[0].records, [{ result: data }]);
		assert.deepEqual(messages.map(({ type }) => type), ["WARNING", "INFO"], data);
		assert.match(messages[0].message, /could not be determined.*parsed as 'plain'/);
		assert.match(messages[1].message, /Set the parameter 'as'/);
		assert.ok(messages[1].message.includes(JSON.stringify(AS_OPTIONS)));
	};

	//---------------------------------
	// Expected A
	it("all options are supported, every other value is an error with the list of the options", () => {
		for(const as of AS_OPTIONS) {
			const data = as.startsWith("json") ? '{"A": 1}' : (as.startsWith("xml") ? XML : CSV);
			assert.deepEqual(run(data, "as="+as).messages, [], as);
		}
		for(const data of [CSV, PEOPLE]) {
			const { messages, payload } = run(data, "as=unknown");
			assert.equal(payload[0].records.length, 0);
			assert.deepEqual(messages, [{ type: "ERROR", message: "source direct: value as='unknown' is not supported. Available options: "+JSON.stringify(AS_OPTIONS) }]);
		}
	});

	it("csv, also with another separator", () => {
		assert.deepEqual(parse(CSV, "as=csv"), CSV_RECORDS);
		assert.deepEqual(parse("A;B\n1,5;2", "as=CSV csvSeparator=';'"), [{ A: "1,5", B: "2" }]);
		assert.deepEqual(parse("A\n1\n2", "as=csv"), [{ A: "1" }, { A: "2" }]);
	});

	it("json and jsonlines", () => {
		assert.deepEqual(parse('[{"A": 1}, {"A": {"B": [true, null]}}]', "as=json"), [{ A: 1 }, { A: { B: [true, null] } }]);
		assert.deepEqual(parse('{"A": 1}', "as=json"), [{ A: 1 }]);
		assert.deepEqual(parse('{"A": 1}\n{"A": 2}\r\n{"A": 3}\n', "as=jsonlines"), [{ A: 1 }, { A: 2 }, { A: 3 }]);
	});

	it("lines, plain and http", () => {
		assert.deepEqual(parse("first äöü\nsecond, line", "as=lines"), [{ line: "first äöü" }, { line: "second, line" }]);
		assert.deepEqual(parse("Windows\r\nline breaks", "as=lines"), [{ line: "Windows" }, { line: "line breaks" }]);
		// also if the text could be parsed
		for(const as of ["plain", "http"]) { assert.deepEqual(parse(CSV, "as="+as), [{ result: CSV }], as); }
	});

	it("xml and xmltree", () => {
		assert.deepEqual(parse(XML, "as=xml"), XML_RECORDS);
		assert.deepEqual(parse(XML, "as=xmltree"), [{ ...XML_RECORDS[0], children: XML_RECORDS.slice(1).map(record => ({ ...record, children: [] })) }]);
	});

	it("html, htmltree and htmltables", () => {
		assert.deepEqual(parse(HTML, "as=html | filter tag=='h1' | keep key, text"), [{ key: "html.body.h1", text: "Hello" }]);
		const [tree, ...others] = parse(HTML, "as=htmltree");
		assert.deepEqual(others, []);
		assert.deepEqual(tree.children.map(({ tag }) => tag), ["head", "body"]);
		assert.deepEqual(tree.children[1].children.map(({ tag }) => tag), ["h1", "table", "br"]);
		// one record for every row, the row with the headers has no data
		assert.deepEqual(parse(HTML, "as=htmltables").map(({ data }) => data), [{}, { A: "1", B: "2" }]);
	});

	it("text that does not fit to the option: error, no records", () => {
		for(const [as, data] of [["json", '{"A": '], ["jsonlines", '{"A": 1}\n{"A": '], ["xml", "<a><b></a>"], ["xmltree", "text"]]) {
			const { messages, payload } = run(data, "as="+as);
			assert.deepEqual(payload[0].records, [], as);
			assert.deepEqual(messages.map(({ type }) => type), ["ERROR"], as);
		}
		assert.match(run('{"A": ', "as=json").messages[0].message, /^source direct: The data could not be parsed as 'json': /);
	});

	//---------------------------------
	// Expected B
	it("auto is the default", () => {
		for(const data of [CSV, XML, '[{"A": 1}]', "any text", PEOPLE]) {
			assert.deepEqual(
				  run(data, "").payload[0].records
				, run(data, "as=auto").payload[0].records);
			assert.deepEqual(run(data, "").messages, run(data, "as=auto").messages);
		}
		assert.deepEqual(parse(CSV), CSV_RECORDS);
	});

	//---------------------------------
	// Expected C
	it("auto detects JSON", () => {
		assert.deepEqual(parse('[{"A": 1}, {"A": 2}]'), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(parse('\uFEFF \n{"A": "x,y",\n"B": 2}\n'), [{ A: "x,y", B: 2 }]);
		assert.deepEqual(parse("{A: 'tolerant'}"), [{ A: "tolerant" }]);
		assert.deepEqual(parse("[]"), []);
		// same warning as for an array
		assert.match(run('[1, {"A": 1}]').messages[0].message, /1 value\(s\) have been ignored/);
	});

	it("auto detects CSV", () => {
		assert.deepEqual(parse("\uFEFF"+CSV.replaceAll("\n", "\r\n")+"\r\n"), CSV_RECORDS);
		assert.deepEqual(parse("A,B,C\n1,,3\n,2,\n"), [{ A: "1", B: null, C: "3" }, { A: null, B: "2", C: null }]);
		assert.deepEqual(parse("A;B\n1;2", "csvSeparator=';'"), [{ A: "1", B: "2" }]);
		assert.deepEqual(parse("A\tB\n1\t2\n3\t", "csvSeparator='\t'"), [{ A: "1", B: "2" }, { A: "3", B: null }]);
	});

	it("auto detects XML", () => {
		assert.deepEqual(parse(XML), XML_RECORDS);
		assert.deepEqual(parse("\n  "+XML), XML_RECORDS);
	});

	//---------------------------------
	// Expected C and D
	it("auto falls back to plain with a warning and an info", () => {
		for(const data of [
			  "just a text"
			, "  blanks stay \n"
			, "Dear Juno,\nthis is, as you see, a letter."
			, "A,B,C"						// no record
			, "A,B\n1,2\n1,2,3"				// other number of values
			, "A,A\n1,2"					// names are not unique
			, "A;B\n1;2"					// other separator
			, "42"
			, '{"A": 1, "B": 2}\n{"A": 3, "B": 4}'	// looks like CSV, but is not
			, '{"A": 1, '
			, "[INFO]"
			, "[INFO] started, ok\n[INFO] stopped, ok"
			, "<a><b></a>"
			, "<p>one, two<br>\nthree, four"
		]) {
			assertFallback(data);
			assertFallback(data, "as=auto");
		}
	});

	it("no messages about the fallback if plain was selected", () => {
		assert.deepEqual(parse("just a text", "as=plain"), [{ result: "just a text" }]);
	});

	//---------------------------------
	// Expected E
	it("data() accepts objects, arrays and strings", () => {
		assert.deepEqual(parse({ A: 1 }), [{ A: 1 }]);
		assert.deepEqual(parse(PEOPLE), PEOPLE);
		assert.deepEqual(parse(CSV), CSV_RECORDS);
		assert.deepEqual(parse(JSON.stringify(PEOPLE)), PEOPLE);
	});

	it("objects and arrays are used as they are for every option", () => {
		for(const as of AS_OPTIONS) {
			const { messages, payload } = run(PEOPLE, "as="+as);
			assert.deepEqual(payload[0].records, PEOPLE, as);
			assert.deepEqual(messages.map(({ type }) => type), as.match(/^(auto|json|jsonlines)$/) ? [] : ["INFO"], as);
		}
	});

	it("empty string: same warning as without data", () => {
		for(const data of ["", " \n\t"]) {
			const { messages, payload } = run(data);
			assert.equal(payload[0].records.length, 0);
			assert.deepEqual(messages.map(({ type }) => type), ["WARNING"]);
			assert.match(messages[0].message, /There is no data/);
		}
	});

	it("a string can be used multiple times, with other options, limit and time frame", () => {
		const result = new CFWQuery("| source direct | set VALUE=0 ; | source direct limit=1 ; | source direct as=lines").data(CSV).execute();
		assert.deepEqual(result.messages, [{ type: "INFO", message: "One or more sources have reached their fetch limit." }]);
		assert.deepEqual(result.payload.map(({ records }) => records), [
			  CSV_RECORDS.map(record => ({ ...record, VALUE: 0 }))
			, [CSV_RECORDS[0]]
			, CSV.split("\n").map(line => ({ line }))
		]);

		const query = new CFWQuery("| source direct timefield=T | keep T").data("T,V\n1000,a\n2000,b\n3000,c").timeframe(1500, 2500);
		assert.deepEqual(getRecords(query), [{ T: "2000" }]);
	});

	it("the text is never a part of the query", () => {
		const evil = "' | source random records=50 #";
		assert.deepEqual(parse(evil, "as=plain"), [{ result: evil }]);
	});

	it("the editor passes a string to the query", async () => {
		const page = createPage();
		const result = await page.CFWQuery.createEditor(page.target, { query: "| source direct", data: CSV }).execute();
		assert.deepEqual(JSON.parse(JSON.stringify(result.payload[0].records)), CSV_RECORDS);
		assert.deepEqual([...page.target.querySelectorAll(".cfwq-editor-results tbody td")].map(cell => cell.textContent), ["Juno", "29", "Pan, the second", "68"]);
	});

	it("the manual describes all options", () => {
		const html = fs.readFileSync(new URL("../../docs/sources/source_direct.html", import.meta.url), "utf8");
		assert.deepEqual([...html.matchAll(/<li><b>([a-z]+):&nbsp;/g)].map(match => match[1]), AS_OPTIONS);
	});
});

//#############################################################################################################
// Parameters
//#############################################################################################################
describe("parameters", () => {

	it("param() returns values with their type", () => {
		for(const value of ["text", 42, 1.5, true, false, [1, "a"], { a: 1 }]) {
			assert.deepEqual(getRecord(new CFWQuery("| source empty | set X=param('p')").param("p", value)).X, value);
		}
	});

	it("param() never handles a value as a part of the query", () => {
		const evil = "' | source random records=50 #";
		assert.deepEqual(getRecords(new CFWQuery("| source empty | set X=param('p')").param("p", evil)), [{ X: evil }]);
	});

	it("placeholders are replaced with the value, defaults are used if there is none", () => {
		const query = "| paramdefaults a='default' b='default' | source empty | set A='$a$' B='$b$' C=param('a') D=param('b')";
		assert.deepEqual(getRecord(new CFWQuery(query).param("a", "mine")), { A: "mine", B: "default", C: "mine", D: "default" });
	});

	it("params(), the last value wins", () => {
		assert.deepEqual(getRecord(new CFWQuery("| source empty | set X=param(x) Y=param(y)").params({ x: 1, y: 2 }).param("x", 3)), { X: 3, Y: 2 });
	});

	it("a query can be executed multiple times with other values", () => {
		const query = new CFWQuery("| source direct | filter VALUE > param('min')").data(PEOPLE);
		assert.equal(query.param("min", 40).execute().payload[0].records.length, 3);
		assert.equal(query.param("min", 60).execute().payload[0].records.length, 2);
	});
});

//#############################################################################################################
// Time Frame
//#############################################################################################################
describe("time frame", () => {

	const TIMES = "| source empty | set E=earliest() L=latest()";

	it("the default are the last 30 minutes", () => {
		const { E, L } = getRecord(TIMES);
		// like in Java, both of them read the clock: there can be some milliseconds between them
		assert.ok(Math.abs(L - E - 30 * 60 * 1000) < 1000, String(L - E));
		assert.ok(Math.abs(Date.now() - L) < 5000);
	});

	it("offset", () => {
		for(const [offset, minutes] of [["15-m", 15], ["2-h", 120], ["1-d", 1440]]) {
			const { E, L } = getRecord(new CFWQuery(TIMES).timeframe({ offset }));
			// a day with a change to or from daylight saving time is one hour longer or shorter
			assert.ok(Math.abs((L - E) / 60000 - minutes) < (offset === "1-d" ? 60 : 0) + 1/60, offset);
		}
	});

	it("earliest and latest", () => {
		assert.deepEqual(getRecord(new CFWQuery(TIMES).timeframe({ earliest: 1000, latest: new Date(5000) })), { E: 1000, L: 5000 });
		assert.deepEqual(getRecord(new CFWQuery(TIMES).timeframe({ latest: 1e12 })), { E: 1e12 - 30 * 60 * 1000, L: 1e12 });
	});

	it("placeholders $earliest$ and $latest$", () => {
		assert.deepEqual(getRecord(new CFWQuery("| source empty | set E='$earliest$' L='$latest$'").timeframe({ earliest: 1000, latest: 5000 })), { E: "1000", L: "5000" });
	});

	it("time zone of the client", () => {
		const query = "| source empty | set UTC=earliest('HH:mm') CLIENT=earliest('HH:mm', true)";
		assert.deepEqual(getRecord(new CFWQuery(query).timeframe({ earliest: 0, latest: 1, clientTimezoneOffset: -120 })), { UTC: "00:00", CLIENT: "02:00" });
	});

	it("wrong values: error message", () => {
		for(const settings of [{ offset: "x" }, { earliest: "yesterday" }, { latest: NaN }]) {
			const result = new CFWQuery(TIMES).timeframe(settings).execute();
			assert.equal(result.success, false);
			assert.match(result.messages[0].message, /time frame/);
		}
	});

	describe("data types", () => {

		const { CFWTimeframe } = CFWQuery;
		const MINUTE = 60 * 1000;
		const execute = (...time) => getRecord(new CFWQuery(TIMES).timeframe(...time));
		const assertUntilNow = ({ E, L }, minutes) => {
			// like in Java, the current time is read for each of them, so a few milliseconds can be in between
			const difference = L - E - minutes * MINUTE;
			assert.ok(difference >= 0 && difference < 100, difference+" ms");
			assert.ok(Math.abs(Date.now() - L) < 5000);
		};

		it("two times in milliseconds", () => {
			assert.deepEqual(execute(1000, 5000), { E: 1000, L: 5000 });
			assert.deepEqual(execute(0, 5000), { E: 0, L: 5000 }, "0 is a time too");
			assert.deepEqual(execute(-5000, 0), { E: -5000, L: 0 });
			assert.deepEqual(execute(1000.9, 5000.9), { E: 1000, L: 5000 });
		});

		it("two dates, or a date and milliseconds", () => {
			const [earliest, latest] = [new Date("2026-01-01T00:00:00Z"), new Date("2026-02-01T12:30:00Z")];
			const expected = { E: earliest.getTime(), L: latest.getTime() };
			assert.deepEqual(execute(earliest, latest), expected);
			assert.deepEqual(execute(earliest, latest.getTime()), expected);
			assert.deepEqual(execute(earliest.getTime(), latest), expected);
		});

		it("dates of another window and objects of Moment.js", () => {
			const { window } = createPage(["moment"]);
			const other = new window.Date(1000);
			assert.equal(other instanceof Date, false);
			assert.deepEqual(execute(other, new window.Date(5000)), { E: 1000, L: 5000 });
			assert.deepEqual(execute(window.moment(1000), window.moment(5000)), { E: 1000, L: 5000 });
			assert.deepEqual(execute({ earliest: window.moment(1000), latest: other }), { E: 1000, L: 1000 });
		});

		it("only one of the times", () => {
			const start = Date.now() - 90 * MINUTE;
			for(const args of [[start], [new Date(start)], [start, null], [start, undefined], [{ earliest: start }]]) {
				const { E, L } = execute(...args);
				assert.equal(E, start);
				assert.ok(Math.abs(Date.now() - L) < 5000);
			}
			assert.deepEqual(execute(null, 60 * MINUTE), { E: 30 * MINUTE, L: 60 * MINUTE });
		});

		it("nothing: the last 30 minutes", () => {
			for(const args of [[], [null], [undefined], [null, null], [{}], [new CFWTimeframe()]]) { assertUntilNow(execute(...args), 30); }
		});

		it("an instance of CFWTimeframe", () => {
			assertUntilNow(execute(new CFWTimeframe().setOffset(2, "h")), 120);
			assertUntilNow(execute(new CFWTimeframe('{"offset": "15-m"}')), 15);
			assert.deepEqual(execute(new CFWTimeframe().setEarliest(1000).setLatest(new Date(5000))), { E: 1000, L: 5000 });
			assert.deepEqual(execute(new CFWTimeframe('{"earliest": 1000, "latest": 5000}')), { E: 1000, L: 5000 });
			assert.deepEqual(execute(new CFWTimeframe().setLatest(60 * MINUTE)), { E: 30 * MINUTE, L: 60 * MINUTE });

			const { E, L } = execute(new CFWTimeframe().setEarliest(1000));
			assert.equal(E, 1000);
			assert.ok(Math.abs(Date.now() - L) < 5000);
		});

		it("an instance can be used multiple times, later changes have no effect on the query", () => {
			const timeframe = new CFWTimeframe().setEarliest(1000).setLatest(5000);
			const before = timeframe.toString();
			const first = new CFWQuery(TIMES).timeframe(timeframe);
			assert.deepEqual(getRecord(first), { E: 1000, L: 5000 });
			assert.equal(timeframe.toString(), before);

			timeframe.setLatest(9000);
			assert.deepEqual(getRecord(first), { E: 1000, L: 5000 });
			assert.deepEqual(execute(timeframe), { E: 1000, L: 9000 });
		});

		it("time zone of an instance: the one of the browser if it is not defined", () => {
			const query = "| source empty | set CLIENT=earliest('HH:mm', true)";
			const getClient = (...time) => getRecord(new CFWQuery(query).timeframe(...time)).CLIENT;
			assert.equal(getClient(new CFWTimeframe('{"earliest": 0, "latest": 1, "clientTimezoneOffset": -120}')), "02:00");
			assert.equal(getClient(new CFWTimeframe('{"earliest": 0, "latest": 1, "clientTimezoneOffset": 0}')), "00:00");
			assert.equal(getClient(new CFWTimeframe().setEarliest(0).setLatest(1)), getClient(0, 1));
		});

		it("returns the query, the last call wins and nothing of the previous one is left", () => {
			const query = new CFWQuery(TIMES);
			assert.equal(query.timeframe(1, 2), query);
			assert.deepEqual(getRecord(query.timeframe({ offset: "1-h" }).timeframe(new CFWTimeframe().setOffset(1, "d")).timeframe(new Date(1000), new Date(5000))), { E: 1000, L: 5000 });
			assertUntilNow(getRecord(query.timeframe({ offset: "1-h" })), 60);
		});

		it("placeholders and sources use it too", () => {
			assert.deepEqual(getRecord(new CFWQuery("| source empty | set E='$earliest$' L='$latest$'").timeframe(new Date(1000), new Date(5000))), { E: "1000", L: "5000" });
			const data = [{ T: 1000 }, { T: 2000 }, { T: 3000 }];
			assert.deepEqual(getRecords(new CFWQuery("| source direct timefield=T | keep T").data(data).timeframe(1500, 2500)), [{ T: 2000 }]);
		});

		it("wrong values", () => {
			for(const args of [["yesterday", "today"], [NaN, 5000], [1000, NaN], [new Date("x"), new Date()], [1000, {}], [{ offset: "1-h" }, 5000]]) {
				const result = new CFWQuery(TIMES).timeframe(...args).execute();
				assert.equal(result.success, false);
				assert.match(result.messages[0].message, /time frame needs a Date or a number/);
			}
			for(const value of ["2-h", "", true]) { assert.throws(() => new CFWQuery(TIMES).timeframe(value), /TypeError|time frame has to be defined/); }
		});

		it("the examples in README.md work", () => {
			const readme = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
			const [, code] = /#### Set the Time Frame[\s\S]*?```js\r?\n([\s\S]*?)```/.exec(readme);
			const queries = [];
			class RecordingQuery extends CFWQuery {
				execute() {
					queries.push(this);
					return super.execute();
				}
			}
			vm.runInNewContext(code, { CFWQuery: RecordingQuery });

			const [millis, dates, untilNow, offset, january, ...objects] = queries.map(query => {
				assert.ok(getRecords(query).length > 0);
				query.queryString = TIMES;
				return getRecord(query);
			});
			const expected = { E: new Date(2026, 0, 1).getTime(), L: new Date(2026, 0, 31, 23, 59).getTime() };
			assertUntilNow(millis, 120);
			assertUntilNow(offset, 120);
			assert.deepEqual([dates, january], [expected, expected]);
			assert.equal(untilNow.E, expected.E);
			assertUntilNow(objects[0], 120);
			assert.deepEqual(objects.slice(1), [expected]);
		});
	});
});

//#############################################################################################################
// Execute
//#############################################################################################################
describe("execute", () => {

	it("query as object, wrong types", () => {
		assert.equal(new CFWQuery({ queryString: "| source empty" }).execute().payload[0].records.length, 1);
		for(const value of [undefined, null, 5, {}, []]) { assert.throws(() => new CFWQuery(value), /has to be a string/); }
	});

	it("mistakes in the query: success is false, with details about the position", () => {
		const result = new CFWQuery("| source random | filter (").execute();
		assert.equal(result.success, false);
		assert.equal(result.messages[0].type, "ERROR");
		const details = Object.fromEntries(result.payload[0].records.map(record => [record.KEY, record.VALUE]));
		assert.equal(details["Query After Issue"], "(");
	});

	it("target that does not exist: exception before anything is executed", () => {
		const page = createPage();
		assert.throws(() => new page.CFWQuery("| source empty").execute("#unknown"), /does not exist/);
	});

	it("executeAsync: same result, shows it in the element", async () => {
		const page = createPage();
		const query = new page.CFWQuery("| source direct | sort VALUE").data(PEOPLE);
		const promise = query.executeAsync(page.target);
		assert.equal(page.target.querySelector("tbody"), null, "the page can be updated before the query is executed");
		const result = await promise;
		assert.deepEqual(result.payload[0].records, query.execute().payload[0].records);
		assert.equal(page.target.querySelectorAll("tbody tr").length, 5);
	});

	it("executeAsync: the last call wins", async () => {
		const page = createPage();
		const first = new page.CFWQuery("| source text text='first'").executeAsync(page.target);
		const second = new page.CFWQuery("| source text text='second'").executeAsync(page.target);
		await Promise.all([first, second]);
		assert.match(page.target.textContent, /second/);
		assert.doesNotMatch(page.target.textContent, /first/);
	});

	it("executeAsync: a target that does not exist rejects the promise", async () => {
		const page = createPage();
		await assert.rejects(() => new page.CFWQuery("| source empty").executeAsync("#unknown"), /does not exist/);
	});

	it("executeAsync: data and messages of queries that run at the same time are never mixed", async () => {
		const { CFWContextRequest } = CFWQuery.internals;
		const before = CFWContextRequest.current;
		const create = number => new CFWQuery("| source direct | set P=param('p') | message [true, 'INFO', 'number '+P]").data([{ N: number }]).param("p", number);

		const promises = [1, 2, 3].map(number => create(number).executeAsync());
		assert.equal(CFWContextRequest.current, before, "nothing is active while waiting");
		const direct = create(4).execute();
		const broken = new CFWQuery("| filter (").executeAsync();

		const results = [...await Promise.all(promises), direct];
		results.forEach((result, index) => {
			assert.deepEqual(result.payload[0].records, [{ N: index+1, P: index+1 }]);
			assert.deepEqual(result.messages, [{ type: "INFO", message: "number "+(index+1) }]);
		});
		assert.equal((await broken).success, false);
		assert.equal(CFWContextRequest.current, before);
		assert.equal(CFWContextRequest.getAlertMap().size(), 0);
	});

	it("executeAsync: lets the page react while a query with many records is running", async () => {
		let ticks = 0;
		const interval = setInterval(() => { ticks++; }, 5);
		const result = await new CFWQuery("| source random records=50000 | set A=VALUE*2 | filter A >= 0 | set B=A+1 | set C=B+1 | set D=C+1").executeAsync();
		clearInterval(interval);
		assert.ok(result.payload[0].records.length > 0);
		assert.ok(ticks >= 3, ticks+" ticks");
	});

	it("executeAsync: commands that are interrupted return the same result", async () => {
		const { Steps } = CFWQuery.internals;
		const data = Array.from({ length: 40 }, (value, i) => ({ NR: i, G: "g"+(i % 3), V: (i * 7) % 11, EMPTY: null, LIST: [i, i + 1], O: { X: i } }));
		const COMMANDS = ["aggregate BY=G S=sum(V)", "bollbands by=G field=V period=3", "changepoint by=G field=V", "crates by=V type=number step=3", "distinct G"
			, "each [NR, V]", "filter V > 4", "formatfield V=prefix,'x'", "forwardfill by=G EMPTY", "hide G", "if V > 5 | set BIG=true | else | set BIG=false | end", "index I=0"
			, "keep NR, V", "maparrays LIST", "message [NR == 39, 'INFO', 'last']", "message 'x' | nomessage", "move V before=NR", "movavg by=G field=V period=3", "movdiff by=G field=V period=3"
			, "movstdev by=G field=V period=3", "nullto value=0", "outlier by=G field=V", "percentiles by=G V", "record [99, 'new']", "remove V", "rename V=W", "renameusefirst", "rsi by=G field=V period=3"
			, "set V=V*2", "skip first=3 last=2", "sort V, NR reverse=true", "stats by=G avg(V) sum(NR)", "statsmatrix column=G row=V count(NR)", "tail 5", "top 5", "topn 5 V", "unbox O replace=true", "undefinedto value=1 fields=[Z]"];
		const run = query => new CFWQuery(query).data(data);

		const before = Steps.MAX_MILLIS;
		Steps.MAX_MILLIS = 0;
		try {
			for(const command of COMMANDS) {
				const query = "| source direct | set COPY=NR | "+command+" | set END=1 ;\n| source direct | mimic";
				const expected = run(query).execute();
				const result = await run(query).executeAsync();
				const clean = ({ success, messages, payload }) => ({ success, messages, payload: payload.map(part => ({ ...part, execTimeMillis: 0 })) });
				assert.deepEqual(clean(result), clean(expected), command);
			}
		}finally {
			Steps.MAX_MILLIS = before;
		}
	});

	it("a query executed by a hook has its own data and messages", () => {
		let inner = null;
		CFWQuery.setHooks({ file: () => {
			inner = new CFWQuery("| source direct | message [true, 'INFO', 'inner']").data([{ A: "inner" }]).execute();
			return "content";
		} });
		try {
			const outer = new CFWQuery("| source empty | set X=fileString(1) | source direct | message [true, 'INFO', 'outer']").data([{ A: "outer" }]).execute();
			assert.deepEqual(inner.payload[0].records, [{ A: "inner" }]);
			assert.deepEqual(inner.messages.map(({ message }) => message), ["inner"]);
			assert.deepEqual(outer.payload[0].records, [{ X: "content", _source: "direct" }, { A: "outer" }]);
			assert.deepEqual(outer.messages.map(({ message }) => message), ["outer"]);
		}finally {
			CFWQuery.setHooks({ file: null });
		}
	});

	it("command execute: the functions are executed once, the command ends by itself", () => {
		for(const count of [0, 1, 500]) {
			const result = new CFWQuery("| globals n=0 | source empty records="+count+" | execute globals('n', globals('n')+1) | set A=1 ; | source empty | set N=globals('n')").execute();
			assert.deepEqual(result.messages, [], count+" records");
			assert.equal(result.payload[0].records.length, count);
			assert.equal(result.payload[1].records[0].N, 1);
		}
	});

	it("executing does not need any library", () => {
		const page = createPage([]);
		assert.equal(new page.CFWQuery("| source random records=3 | chart x=TIME y=VALUE").execute().payload[0].records.length, 3);
	});

	it("time limit and other settings", () => {
		assert.throws(() => CFWQuery.setConfig("unknown", 1), /Unknown setting/);
		assert.throws(() => CFWQuery.setConfig("Fetch Limit Default", 0), /whole number/);
		const page = createPage([]);
		page.CFWQuery.setConfig("Fetch Limit Default", 7);
		assert.equal(new page.CFWQuery("| source random records=20").execute().payload[0].records.length, 7);
	});
});

//#############################################################################################################
// Hooks
//#############################################################################################################
describe("hooks", () => {

	const NONE = { file: null, excel: null, storedQuery: null, credentials: null, user: null, hasPermission: null, listFiles: null };
	afterEach(() => CFWQuery.setHooks(NONE));

	it("without a hook: error message with the name of the hook, no invented data", () => {
		const queries = {
			  "| source empty | set X=fileString(1)": "file"
			, "| source empty | set X=fileJson(1)": "file"
			, "| source empty | set X=fileCSV(1)": "file"
			, "| source empty | set X=fileExcel(1)": "file"
			, "| source empty | set X=credentials('a')": "credentials"
			, "| source empty | set X=userdata()": "user"
			, "| stored query=1": "storedQuery"
		};
		for(const [query, hook] of Object.entries(queries)) {
			const result = new CFWQuery(query).execute();
			assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes("the hook '"+hook+"'")), query+": "+JSON.stringify(result.messages));
			const value = result.payload[0].records[0]?.X ?? null;
			assert.ok(value === null || Object.values(value).every(entry => entry === null), query);
		}
	});

	it("files", () => {
		const files = { 1: "A;B\n1;x\n2;y", 2: '{"key": [1, 2]}' };
		CFWQuery.setHooks({ file: id => files[id] ?? null });
		assert.equal(getRecord("| source empty | set X=fileString({id: 1, name: 'a.csv'})").X, files[1]);
		assert.deepEqual(getRecord("| source empty | set X=fileCSV(1, ';')").X.map(row => row.B), ["x", "y"]);
		assert.deepEqual(getRecord("| source empty | set X=fileJson(2)").X, { key: [1, 2] });

		CFWQuery.setHooks({ file: id => (id === 4) ? "A,B\n1,x" : files[id] ?? null });
		assert.deepEqual(getRecord("| source empty | set X=fileCSV(4)").X.map(row => row.B), ["x"], "the default separator is a comma");

		const missing = new CFWQuery("| source empty | set X=fileString(3)").execute();
		assert.equal(missing.payload[0].records[0].X, null);
		assert.match(missing.messages[0].message, /ID 3 could not be found/);
	});

	it("excel files", () => {
		const calls = [];
		CFWQuery.setHooks({ excel: (...parameters) => { calls.push(parameters); return [{ A: 1 }, { A: 2 }]; } });
		assert.deepEqual(getRecord("| source empty | set X=fileExcel(5, 'Sheet', false)").X, [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(calls, [[5, "Sheet", false]]);
	});

	it("stored queries, with parameters", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 7) ? "| paramdefaults n=1 | source random records=param(n)" : null });
		assert.equal(getRecords("| stored query={id: 7, name: 'x'}").length, 1);
		assert.equal(getRecords("| stored query=7 params={n: 4}").length, 4);
	});

	it("stored queries: the parameters are only for the stored query", () => {
		CFWQuery.setHooks({ storedQuery: () => "| paramdefaults other='default' | set INNER=param(n) OTHER=param(other) OUTER=param(x)" });
		const query = new CFWQuery("| source empty | set BEFORE=param(n) | stored query=1 params={n: 'inner'} | set AFTER=param(n) LEAKED=param(other)")
				.param("n", "outer").param("x", "visible");
		assert.deepEqual(getRecords(query), [{ BEFORE: "outer", INNER: "inner", OTHER: "default", OUTER: "visible", AFTER: "outer", LEAKED: null }]);
	});

	it("stored queries: an ID that does not exist", () => {
		CFWQuery.setHooks({ storedQuery: () => null });
		const result = new CFWQuery("| source empty | stored query=99").execute();
		assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && /ID '99' could not be found/.test(message)), JSON.stringify(result.messages));
	});

	it("stored queries: remove the only or the last command", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 1) ? "| source random records=5" : "| source random records=5 | top 2" });
		assert.deepEqual(getRecords("| source empty | set A=1 | stored query=1 remove=['source']"), [{ A: 1 }]);
		assert.equal(getRecords("| stored query=2").length, 2);
		assert.equal(getRecords("| stored query=2 remove=['top']").length, 5);
		assert.equal(getRecords("| stored query=2 remove=['top', 'source']").length, 0);
	});

	it("credentials", () => {
		CFWQuery.setHooks({ credentials: idOrName => (idOrName === "myCreds") ? { account: "me", password: "secret" } : null });
		assert.equal(getRecord("| source empty | set X=credentials('myCreds').password").X, "secret");
		assert.match(new CFWQuery("| source empty | set X=credentials('other')").execute().messages[0].message, /'other' could not be found/);
		assert.equal(new CFWQuery("| source empty | set X=credentials('my'+'Creds')").execute().success, false, "the name can't be dynamic");
	});

	it("user", () => {
		CFWQuery.setHooks({ user: name => (name === null) ? { id: 1, username: "current" } : (name === "hera") ? { id: 2, username: "hera" } : null });
		const record = getRecord("| source empty | set A=userdata().username B=userdata('hera').id C=userdata('unknown').id");
		assert.deepEqual(record, { A: "current", B: 2, C: null });
	});

	it("permissions", () => {
		const page = createPage([]);
		let requests = 0;
		page.window.XMLHttpRequest = class { constructor() { requests++; throw new Error("no requests in this test"); } };
		const query = "| source web url='https://example.test/data.json'";

		const asked = [];
		page.CFWQuery.setHooks({ hasPermission: permission => { asked.push(permission); return false; } });
		const result = new page.CFWQuery(query).execute();
		assert.deepEqual([...new Set(asked)].sort(), ["Query: Admin", "Web Extensions"]);
		assert.equal(result.success, false);
		assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes("User does not have permission to use the source: web")), JSON.stringify(result.messages));
		// the payload only explains where in the query the mistake is
		assert.deepEqual([...result.payload].map(payload => [...payload.detectedFields].join()), ["KEY,VALUE"]);
		assert.equal(requests, 0, "no request is sent");

		// one of both permissions is enough, the request is made
		for(const permitted of ["Query: Admin", "Web Extensions"]) {
			requests = 0;
			page.CFWQuery.setHooks({ hasPermission: permission => permission === permitted });
			new page.CFWQuery(query).execute();
			assert.equal(requests, 1, permitted);
		}
	});

	it("unknown names, wrong types and promises", () => {
		assert.throws(() => CFWQuery.setHooks({ unknown: () => 1 }), /Unknown hook/);
		assert.throws(() => CFWQuery.setHooks({ file: "text" }), /has to be a function/);
		CFWQuery.setHooks({ file: async () => "text" });
		assert.match(new CFWQuery("| source empty | set X=fileString(1)").execute().messages[0].message, /returned a promise/);
	});
});

//#############################################################################################################
// Differences to the Java original
//#############################################################################################################
describe("cases where the Java original fails", () => {

	it("mimic without an earlier result", () => {
		assert.match(new CFWQuery("| mimic").execute().messages[0].message, /no earlier result/);
		assert.match(new CFWQuery("| source empty; | mimic name='unknown'").execute().messages[0].message, /'unknown'/);
	});

	it("mimic executes the previous query again", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records, PEOPLE.slice(0, 2));
		assert.deepEqual(result.payload[1].records, PEOPLE.slice(0, 2));
	});

	it("mimic of a query that only has the command mimic: there is nothing left to execute", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic ; | mimic").data(PEOPLE).execute();
		assert.equal(result.success, true);
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 2, 0]);
	});

	it("mimic removes the last command", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic remove=['top']").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 5]);
	});

	it("mimic with another keep: only the kept columns are displayed", () => {
		const page = createPage();
		const result = new page.CFWQuery(`| globals multidisplay=3 # display 3 results in one row
| metadata
	name="test" # set name of this query
	custom=["A","B","C"] # a custom parameter
| source random records = 15
| set CUSTOM = randomFrom(meta(custom)) # use custom parameter
| keep TIME, LOCATION, CUSTOM
; # Begin of Second Query
| metadata
	custom=["X","Y","Z"] # set metadata for this query
| mimic name="test" remove=[metadata, keep]  # select query "test" and remove commands "metadata" and "keep"
| keep CUSTOM, VALUE # define keep for this query`).execute(page.target);

		assert.equal(result.messages.length, 0);
		const [first, second] = JSON.parse(JSON.stringify(result.payload));
		assert.deepEqual(first.detectedFields, ["TIME", "LOCATION", "CUSTOM"]);
		assert.deepEqual(second.detectedFields, ["CUSTOM", "VALUE"]);
		assert.equal(second.records.length, 15);
		for(const record of first.records) { assert.match(record.CUSTOM, /^[ABC]$/); }
		for(const record of second.records) {
			assert.deepEqual(Object.keys(record), ["CUSTOM", "VALUE"]);
			assert.match(record.CUSTOM, /^[XYZ]$/);
		}

		const tables = [...page.target.querySelectorAll("table")].map(table => [...table.querySelectorAll("thead th")].map(cell => cell.textContent));
		assert.deepEqual(tables, [["TIME", "LOCATION", "CUSTOM"], ["CUSTOM", "VALUE"]]);
		assert.doesNotMatch(page.target.textContent, /undefined/);
	});

	describe("the columns are the fields of the records, whatever the order of the commands is", () => {
		const RECORD = "| record [N, V, T] ['a', 1, 'x'] ['b', 2, 'y'] ";
		const FIRST = "| metadata name='q' "+RECORD+"| set C=1 | keep N, C ; ";
		const MIMIC = "| mimic name='q' remove=[metadata, keep] ";
		const QUERIES = {
			  [RECORD+"| set X=1 | keep N"]: "N"
			, [RECORD+"| keep N | set X=1"]: "N,X"
			, [RECORD+"| set X=1 | remove X, V"]: "N,T"
			, [RECORD+"| set X=1 | rename X=Y | keep Y, N"]: "Y,N"
			, [RECORD+"| index name=I | keep I, N | set X=1"]: "I,N,X"
			, [RECORD+"| set X=1 | stats by=X COUNT=count()"]: "X,COUNT"
			, ["| source random records=2 | set X=1 | keep VALUE"]: "VALUE"
			, ["| source random records=2 | keep VALUE | source random records=2 | set X=1 | keep X, VALUE"]: "X,VALUE"
			, [RECORD+"| set X=1 | forwardfill X"]: "N,V,T,X"
			, [RECORD+"| forwardfill V by=N"]: "N,V,T"
			, [FIRST+"| mimic name='q'"]: "N,C"
			, [FIRST+MIMIC]: "N,V,T,C"
			, [FIRST+MIMIC+"| remove V"]: "N,T,C"
			, [FIRST+MIMIC+"| rename V=W | keep W"]: "W"
			, [FIRST+MIMIC+"| set Z=1 | keep Z, C"]: "Z,C"
			, [FIRST+MIMIC+"| stats by=T COUNT=count()"]: "T,COUNT"
			, [FIRST+MIMIC+"| keep C "+MIMIC+"| keep C, V"]: "C,V"
			, [FIRST+MIMIC+"| keep C | source random records=1 | keep C, VALUE"]: "C,VALUE"
			, [FIRST+"| source random records=1 | keep VALUE | mimic name='q' | keep C"]: "C"
			, ["| metadata name='s' | source random records=2 ; | source random records=1 | keep VALUE | mimic name='s' | keep VALUE, FIRSTNAME"]: "VALUE,FIRSTNAME"
			, ["| stored query=1 remove=['keep'] | keep V"]: "V"
		};
		for(const [query, expected] of Object.entries(QUERIES)) {
			it(query, () => {
				CFWQuery.setHooks({ storedQuery: () => RECORD+"| keep N" });
				try {
					const { messages, payload } = new CFWQuery(query).execute();
					assert.deepEqual(messages, []);
					const { detectedFields, records } = payload.at(-1);
					assert.equal(detectedFields.join(), expected);
					assert.deepEqual([...new Set(records.flatMap(record => Object.keys(record)))].sort(), expected.split(",").sort());
				}finally {
					CFWQuery.setHooks({ storedQuery: null });
				}
			});
		}
	});

	it("loops that would never end", () => {
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], 0)").X, [[1, 2, 3]]);
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], -5)").X, [[1, 2, 3]]);
		const crates = new CFWQuery("| source random records=2 | crates by=FIRSTNAME type=alpha step=0.5").execute();
		assert.ok(crates.messages.some(({ message }) => /has to be 1 or greater/.test(message)));
		assert.equal(new CFWQuery("| source empty | set X=\"").execute().success, false);
	});

	it("crates: type alpha with step 0 uses the default of 10", () => {
		const query = step => new CFWQuery("| source direct | crates by=FIRSTNAME type=alpha step="+step).data(PEOPLE);
		assert.deepEqual(getRecords(query(0)), getRecords(query(10)));
	});

	it("an empty separator for CSV ends with a result or a message", () => {
		assert.deepEqual(getRecords("| source csv separator='' data='A,B\n1,2'"), [{ A: "1", B: "2" }]);
		const result = new CFWQuery("| source empty | set X='A,B' | parsecsv X separator=''").execute();
		assert.ok(result.messages.some(({ message }) => /separator for CSV data must not be empty/.test(message)), JSON.stringify(result.messages));
	});

	it("member access of a function result is evaluated for every record", () => {
		const data = [{ K: "a", a: { n: 1 }, b: { n: 2 } }, { K: "b", a: { n: 3 }, b: { n: 4 } }];
		const records = getRecords(new CFWQuery("| source direct | set X=value(K).n | keep X").data(data));
		assert.deepEqual(records, [{ X: 1 }, { X: 4 }]);
	});

	it("a field with the name __proto__ is a normal field", () => {
		const text = '[{"__proto__": {"polluted": "yes"}, "A": 1}]';
		for(const query of [
				  new CFWQuery("| source json data='"+text+"' | set B=2 | sort A")
				, new CFWQuery("| source direct | set B=2 | sort A").data(JSON.parse(text))
				, new CFWQuery("| source empty | set __proto__='yes' A=1 B=2")
		]) {
			const [record] = getRecords(query);
			assert.equal(record.A, 1);
			assert.equal(record.B, 2);
			assert.ok(Object.hasOwn(record, "__proto__"));
			assert.equal(Object.getPrototypeOf(record), Object.prototype);
			assert.equal({}.polluted, undefined);
			assert.equal(Object.hasOwn(Object.prototype, "polluted"), false);
		}
	});

	it("parsecsv and other commands without any records", () => {
		assert.deepEqual(getRecords("| source empty records=0 | parsecsv X"), []);
	});

	it("bollbands has the documented defaults", () => {
		const records = getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V");
		assert.match(CFWQuery.CFWQueryManual.getPageHTML("COMMAND", "bollbands"), /Default: 20/);
		assert.deepEqual(records, getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V period=20"));
		assert.ok(records[24]["boll-lower"] < records[24]["boll-movavg"] && records[24]["boll-movavg"] < records[24]["boll-upper"], JSON.stringify(records[24]));
	});
});

//#############################################################################################################
// Defects of the original that are kept, because a change would change the results of existing queries. These
// tests do not say that the behaviour is good: they make sure that docs/PORTING.md is correct.
//#############################################################################################################
describe("parsecsv", () => {

	const parse = (rows, parameters = "X") => getRecords(new CFWQuery("| source direct | parsecsv "+parameters).data(rows.map(row => (typeof row === "string") ? { X: row } : row)));

	it("the examples of the manual have the expected results", () => {
		const queries = [];
		const element = createPage().CFWQuery.CFWQueryManual.createPage("COMMAND", "parsecsv", query => queries.push(query))[0];
		for(const button of element.querySelectorAll(".cfwq-try")) { button.click(); }

		const ARGENTA = { Firstname: "Argenta", Lastname: "Aurumia", Value: "8008" };
		const AURORA = { Firstname: "Aurora", Lastname: "Bergusson", Value: "42" };
		const HERA = { Firstname: "Hera", Lastname: "Lindstroem", Value: "88" };
		const createMore = (Age, dessert) => ({ Gender: "Female", Age, "Favorite Dessert": dessert+" Tiramisu" });
		const expected = [
			  [AURORA, HERA]
			, [ARGENTA, AURORA, HERA]
			, [{ ...ARGENTA, ...createMore("21", "Coffee") }, { ...AURORA, ...createMore("14", "Strawberry") }, { ...HERA, ...createMore("675", "Amaretto") }]
			, [AURORA, ARGENTA, HERA, { Firstname: "Fernanda", Lastname: "Ramirez", Value: "22" }]
			, [AURORA, HERA]
		];
		assert.equal(queries.length, expected.length);
		queries.forEach((query, index) => assert.deepEqual(getRecords(query), expected[index], query));
	});

	it("the first record is the header, other fields stay the same", () => {
		assert.deepEqual(parse([{ X: "A,B", ID: 0 }, { X: "1,2", ID: 1 }, { X: "3,4", ID: 2 }]), [{ X: { A: "1", B: "2" }, ID: 1 }, { X: { A: "3", B: "4" }, ID: 2 }]);
		assert.deepEqual(parse(["A,B"]), []);
	});

	it("parameters header and separator, in any order", () => {
		const expected = [{ X: { A: "1", B: "2,5" } }, { X: { A: "3", B: "4" } }];
		assert.deepEqual(parse(["1;2,5", "3;4"], "X separator=';' header='A;B'"), expected);
		assert.deepEqual(parse(["1;2,5", "3;4"], "header='A;B' separator=';' X"), expected);
		assert.deepEqual(parse(["1<>2,5", "3 <> 4"], "X separator='<>' header='A<>B'"), expected);
		// a blank header is ignored
		assert.deepEqual(parse(["A,B", "3,4"], "X header=' '"), [{ X: { A: "3", B: "4" } }]);
	});

	it("quotes, missing values and JSON", () => {
		assert.deepEqual(parse(["A,B,C", "\"x, y\",\"say \"\"hi\"\"\", z ", "1,,3", ",2,", "1", "1,2,3,4"]), [
			  { X: { A: "x, y", B: "say \"hi\"", C: "z" } }
			, { X: { A: "1", B: null, C: "3" } }
			, { X: { A: null, B: "2", C: null } }
			, { X: { A: "1", B: null, C: null } }
			, { X: { A: "1", B: "2", C: "3" } }
		]);
		assert.deepEqual(parse(["A|B", "{\"n\": 1}|[1, 2]"], "X separator='|'"), [{ X: { A: { n: 1 }, B: [1, 2] } }]);
	});

	it("multiple lines are an array, with their own header or with the parameter", () => {
		assert.deepEqual(parse(["A,B\n1,2\n3,4", "C\n5"]), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { C: "5" } }]);
		assert.deepEqual(parse(["1,2\r\n3,4", "5,6"], "X header='A,B'"), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { A: "5", B: "6" } }]);
	});

	it("values that are not text, empty or missing", () => {
		assert.deepEqual(parse(["A", { X: 42 }, { X: null }, { X: "" }, { Y: 1 }]), [{ X: 42 }, { X: null }, { X: {} }, { Y: 1 }]);
	});

	it("multiple fields: every field has its own header, only one record is removed for them", () => {
		const rows = [{ X: "A", Y: "B,C" }, { X: "1", Y: "2,3" }, { X: "4", Y: "5,6" }];
		assert.deepEqual(parse(rows, "X Y"), [{ X: { A: "1" }, Y: { B: "2", C: "3" } }, { X: { A: "4" }, Y: { B: "5", C: "6" } }]);
		assert.deepEqual(parse(rows, "[X, Y]"), parse(rows, "X, Y"));
	});

	it("mistakes create a clear message", () => {
		const getMessages = (query, data) => new CFWQuery(query).data(data).execute().messages.map(({ message }) => message).join();
		assert.match(getMessages("| source direct | parsecsv X unknown=1", [{ X: "A" }]), /parsecsv: unknown parameter 'unknown'/);
		assert.match(getMessages("| source direct | parsecsv X", [{ Y: "no header" }, { X: "1,2" }]), /parsecsv: there is no header for the field 'X'/);
	});
});

describe("defects of the Java original that are kept", () => {

	const getCrates = (values, settings) => getRecords(new CFWQuery("| source direct | crates by=V "+settings).data(values.map(V => ({ V })))).map(record => record.CRATE);

	it("crates type=number: values between two ranges end in the last crate", () => {
		assert.deepEqual(getCrates([10, 10.5, 11], "type=number step=10"), ["0 - 10", ">= 9991", "11 - 20"]);
	});

	it("crates type=alpha: other values get the last range if the step does not divide 26", () => {
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=10"), ["A - J", "U - Z", "U - Z"]);
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=13"), ["A - M", "N - Z", "Other"]);
	});

	it("topn: the last record is not part of the sum of 'Others'", () => {
		const data = [{ N: "a", V: 100 }, { N: "b", V: 50 }, { N: "c", V: 7 }, { N: "d", V: 1 }];
		const records = getRecords(new CFWQuery("| source direct | topn n=1 value=V label=N others=true").data(data));
		assert.deepEqual(records.map(record => [record.N, record.V]), [["a", 100], ["Others", 57]]);
	});

	it("changepoint and decompose: records of a group that only has null values are returned twice", () => {
		const data = [{ N: 1, V: null }, { N: 2, V: null }];
		for(const command of ["changepoint", "decompose"]) {
			assert.deepEqual(getRecords(new CFWQuery("| source direct | "+command+" field=V").data(data)).map(record => record.N), [1, 2, 1, 2], command);
		}
	});

	it("movstdev: population has no effect", () => {
		const run = population => getRecords(new CFWQuery("| source direct | movstdev field=V period=2 population="+population).data([{ V: 1 }, { V: 5 }, { V: 7 }]));
		assert.deepEqual(run(true), run(false));
	});

	it("round: a precision that is not a number is an error", () => {
		const result = new CFWQuery("| source empty | set X=round(1.256, null)").execute();
		assert.equal(result.messages[0].type, "ERROR");
		assert.equal(getRecord("| source empty | set X=round(1.256, 2)").X, 1.26);
	});

	it("timetruncate: the units M and y return the day before", () => {
		const time = Date.UTC(2026, 11, 28, 17);
		const truncate = unit => new Date(getRecord("| source empty | set X=timetruncate("+time+", '"+unit+"')").X).toISOString();
		assert.deepEqual([truncate("d"), truncate("M"), truncate("y")], ["2026-12-28T00:00:00.000Z", "2026-11-30T00:00:00.000Z", "2025-12-31T00:00:00.000Z"]);
	});

	it("nullif: values with different types are never the same", () => {
		assert.deepEqual(getRecord("| source empty | set A=nullif('5', 5) B=nullif(5, 5) C=nullif('5', '5')"), { A: "5", B: null, C: null });
	});

	it("unknown parameters of a source are ignored", () => {
		assert.equal(getRecords("| source random records=2 unknown=5").length, 2);
	});
});

//#############################################################################################################
// Regular Expressions
//#############################################################################################################
describe("regular expressions work like in Java", () => {

	const evaluate = expression => getRecord("| source empty | set X="+expression).X;

	it("~= is true if a part of the value matches", () => {
		assert.equal(evaluate("('Hello World' ~= 'World')"), true);
		assert.equal(evaluate("('Hello World' ~= '^World')"), false);
		assert.equal(evaluate("('Hello' ~= '(?i)hello')"), true);
	});

	it("matches() is only true if the whole value matches", () => {
		assert.equal(evaluate("matches('Hello World', 'World')"), false);
		assert.equal(evaluate("matches('Hello World', '.*World')"), true);
		assert.equal(evaluate("matches('Hello World', 'Hello')"), false);
		assert.equal(evaluate("matches('Hello', null)"), false);
	});

	it("groups in replacements", () => {
		assert.equal(evaluate("replaceRegex('john smith', '(\\w+) (\\w+)', '$2 $1')"), "smith john");
		assert.equal(evaluate("extract('id=42;', 'id=([0-9]+);')"), "42");
	});

	it("syntax that JavaScript does not have", () => {
		assert.equal(evaluate("replaceRegex('aaab', 'a++b', 'x')"), "x", "possessive quantifier");
		assert.equal(evaluate("replaceRegex('a1 b2', '\\p{Alpha}', '_')"), "_1 _2", "character class of Java");
		assert.equal(evaluate("replaceRegex('A.B', '\\Q.\\E', '-')"), "A-B", "quoted text");
	});

	it("difference: (?i) also ignores the case of letters like Ä", () => {
		assert.equal(evaluate("('ÄPFEL' ~= '(?i)äpfel')"), true);
	});

	it("mistakes: message of the error", () => {
		const result = new CFWQuery("| source empty | filter 'a' ~= '(['").execute();
		assert.equal(result.messages[0].type, "ERROR");
		assert.match(result.messages[0].message, /Unclosed character class/);
	});
});

//#############################################################################################################
// Source random RPG Characters
//#############################################################################################################
describe("source random", () => {

	const RPG_CHARACTERS = "| source random records=100 type=rpgcharacters";
	const STATS = getRecords("| source random type=rpgstats").map(record => record.STAT);
	const FIELDS = ["NAME", "level", "rarity", "class", "rarityMultiplier", ...STATS, ...STATS.map(stat => "MATH_"+stat), "description", "strengths", "weaknesses"];

	it("type=rpgcharacters: the names of the stats are the fields, and not their values", () => {
		assert.equal(STATS.length, 74);

		const result = new CFWQuery(RPG_CHARACTERS).execute();
		assert.deepEqual(result.messages, []);
		const [{ records, detectedFields }] = result.payload;
		assert.equal(records.length, 100);
		assert.deepEqual(detectedFields, FIELDS);

		for(const record of records) {
			assert.deepEqual(Object.keys(record), FIELDS);
			for(const stat of STATS) {
				assert.ok(Number.isInteger(record[stat]) && record[stat] > 0, stat+": "+record[stat]);
				assert.match(record["MATH_"+stat], /^round\(.+ \* rarity\.multiplier\)$/);
			}
		}
	});

	it("type=rpgcharacters: every value is shown below the header it belongs to", () => {
		const page = createPage();
		const [{ records }] = new page.CFWQuery(RPG_CHARACTERS).execute(page.target).payload;
		assert.deepEqual([...page.target.querySelectorAll("thead th")].map(cell => cell.textContent), FIELDS);

		const rows = [...page.target.querySelectorAll("tbody tr")];
		assert.ok(rows.length > 1);
		for(const [index, row] of rows.entries()) {
			assert.deepEqual([...row.children].map(cell => cell.textContent), FIELDS.map(field => String(records[index][field])));
		}
	});

	it("no type has values as names of fields", () => {
		for(const type of ["default", "numbers", "arrays", "series", "stats", "trading", "tickets", "countries", "batchjobs", "rpgnames", "rpgcharacters", "rpgstats", "various"]) {
			const records = getRecords("| source random records=100 type="+type);
			assert.ok(records.length > 0, type);
			for(const field of new Set(records.flatMap(record => Object.keys(record)))) { assert.match(field, /^[A-Za-z][\w ]*$/, type); }
		}
	});
});
