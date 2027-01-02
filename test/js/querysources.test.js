/**************************************************************************************************************
 * Tests for the sources: direct, web, random and others. The source web uses a server on this computer.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { after, before, describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";
import { startMockServer } from "../support/mockServer.js";
import { createPage, openExamplePage } from "../support/page.js";
import { getRecord, getRecords, PEOPLE } from "../support/queries.js";

/*****************************************************************************************************
 * Source direct: uses the data that was handed over by the website with the method data().
 *****************************************************************************************************/
describe("source direct", () => {

	//================================================================
	// An array has one record for each entry, a single object is one record, and an
	// empty array has none.
	//================================================================
	it("array, single object, empty array", () => {
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data(PEOPLE)), PEOPLE);
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data({ A: 1 })), [{ A: 1 }]);
		assert.deepEqual(getRecords(new CFWQuery("| source direct").data([])), []);
	});

	//================================================================
	// The values of the records have the same type and precision as in the data of
	// the website.
	//================================================================
	it("keeps the types of all values", () => {
		const record = { text: "x", empty: "", integer: 5, decimal: 1.5, negative: -3, small: 1e-7, big: 9007199254740991, yes: true, no: false, nothing: null, list: [1, "a", [null]], object: { a: { b: 1 } } };
		assert.deepEqual(getRecord(new CFWQuery("| source direct").data([record])), record);
	});

	//================================================================
	// A date becomes milliseconds, numbers that are not finite become null.
	// Functions and undefined values are left out.
	//================================================================
	it("values that do not exist in JSON", () => {
		const record = getRecord(new CFWQuery("| source direct").data([{ date: new Date(1000), missing: undefined, func: () => 1, nan: NaN, infinity: Infinity, bigint: 10n }]));
		assert.deepEqual(record, { date: 1000, nan: null, infinity: null, bigint: 10 });
	});

	//================================================================
	// The commands of a query work with a copy. The data of the website must be the
	// same after the execution.
	//================================================================
	it("never changes the data", () => {
		const data = [{ A: 1, SUB: { B: 2 } }];
		const copy = structuredClone(data);
		assert.deepEqual(getRecord(new CFWQuery("| source direct | set A=99 SUB.B=99 NEW=1").data(data)), { A: 99, SUB: { B: 99 }, NEW: 1 });
		assert.deepEqual(data, copy);
	});

	//================================================================
	// The data can be read several times in one query, and also in multiple queries.
	//================================================================
	it("can be used multiple times", () => {
		const result = new CFWQuery("| source direct | source direct ; | source direct | top 1").data(PEOPLE).execute();
		assert.deepEqual(result.payload.map(payload => payload.records.length), [10, 1]);
	});

	//================================================================
	// A query that is executed by the function subquery() has access to the same
	// data.
	//================================================================
	it("subquery() can use the data", () => {
		assert.equal(getRecord(new CFWQuery("| source empty | set COUNT=subquery('| source direct | stats COUNT=count() | keep COUNT')").data(PEOPLE)).COUNT, 5);
	});

	//================================================================
	// Missing data is reported by a warning. Values that are not objects cannot be
	// records, the warning contains their number.
	//================================================================
	it("warnings: no data, values that are not objects", () => {
		//-------------------------------------------
		// No data
		const nothing = new CFWQuery("| source direct").execute();
		assert.equal(nothing.payload[0].records.length, 0);
		assert.equal(nothing.messages[0].type, "WARNING");
		assert.match(nothing.messages[0].message, /There is no data/);

		//-------------------------------------------
		// Values that are not objects
		const mixed = new CFWQuery("| source direct").data([1, "x", null, { A: 1 }]).execute();
		assert.deepEqual(mixed.payload[0].records, [{ A: 1 }]);
		assert.match(mixed.messages[0].message, /3 value\(s\) have been ignored/);
	});

	//================================================================
	// Only the first records are used, in the order of the data.
	//================================================================
	it("limit", () => {
		const result = new CFWQuery("| source direct limit=2").data(PEOPLE).execute();
		assert.deepEqual(result.payload[0].records.map(record => record.FIRSTNAME), ["Juno", "Uranus"]);
	});

	//================================================================
	// With the parameter timefield, only records inside of the time frame are
	// returned.
	//================================================================
	it("filters by time", () => {
		//-------------------------------------------
		// Times in milliseconds
		const data = [{ T: 1000 }, { T: 2000 }, { T: 3000 }];
		assert.deepEqual(getRecords(new CFWQuery("| source direct timefield=T | keep T").data(data).timeframe({ earliest: 1500, latest: 2500 })), [{ T: 2000 }]);

		//-------------------------------------------
		// Times as text with a format
		const texts = [{ T: "2026-02-02 10:00" }, { T: "2026-04-02 10:00" }];
		const query = new CFWQuery("| source direct timefield=T timeformat='yyyy-MM-dd HH:mm' | keep T").data(texts)
				.timeframe({ earliest: new Date("2026-02-01T00:00:00Z"), latest: new Date("2026-03-01T00:00:00Z") });
		assert.deepEqual(getRecords(query), [{ T: "2026-02-02 10:00" }]);
	});

	//================================================================
	// Every query has its own data. The second query has none, although the first
	// one had some.
	//================================================================
	it("data of one query is not visible for another one", () => {
		new CFWQuery("| source direct").data(PEOPLE).execute();
		assert.equal(new CFWQuery("| source direct").execute().payload[0].records.length, 0);
	});

	//================================================================
	// An object that contains itself cannot be used as a record. This has to be
	// explained by an error message.
	//================================================================
	it("cyclic data: error message", () => {
		const data = { A: 1 };
		data.self = data;
		const result = new CFWQuery("| source direct").data(data).execute();
		assert.equal(result.success, false);
		assert.match(result.messages[0].message, /cyclic/);
	});
});

/*****************************************************************************************************
 * Source direct with a string as data: the parameter as defines how the text is parsed. The default
 * is to detect the format.
 *****************************************************************************************************/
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

	//================================================================
	// Executes the source with every option. A value that is not supported shows the
	// list of the options.
	//================================================================
	it("all options are supported, every other value is an error with the list of the options", () => {
		//-------------------------------------------
		// Supported Options
		for(const as of AS_OPTIONS) {
			const data = as.startsWith("json") ? '{"A": 1}' : (as.startsWith("xml") ? XML : CSV);
			assert.deepEqual(run(data, "as="+as).messages, [], as);
		}

		//-------------------------------------------
		// Unknown Option
		for(const data of [CSV, PEOPLE]) {
			const { messages, payload } = run(data, "as=unknown");
			assert.equal(payload[0].records.length, 0);
			assert.deepEqual(messages, [{ type: "ERROR", message: "source direct: value as='unknown' is not supported. Available options: "+JSON.stringify(AS_OPTIONS) }]);
		}
	});

	//================================================================
	// The first line contains the names. Values in quotes can contain the separator.
	//================================================================
	it("csv, also with another separator", () => {
		assert.deepEqual(parse(CSV, "as=csv"), CSV_RECORDS);
		assert.deepEqual(parse("A;B\n1,5;2", "as=CSV csvSeparator=';'"), [{ A: "1,5", B: "2" }]);
		assert.deepEqual(parse("A\n1\n2", "as=csv"), [{ A: "1" }, { A: "2" }]);
	});

	//================================================================
	// JSON can be an array or a single object. For jsonlines, every line is an
	// object.
	//================================================================
	it("json and jsonlines", () => {
		assert.deepEqual(parse('[{"A": 1}, {"A": {"B": [true, null]}}]', "as=json"), [{ A: 1 }, { A: { B: [true, null] } }]);
		assert.deepEqual(parse('{"A": 1}', "as=json"), [{ A: 1 }]);
		assert.deepEqual(parse('{"A": 1}\n{"A": 2}\r\n{"A": 3}\n', "as=jsonlines"), [{ A: 1 }, { A: 2 }, { A: 3 }]);
	});

	//================================================================
	// Every line is a record, or the whole text is a single record. The text is not
	// parsed, even if this would be possible.
	//================================================================
	it("lines, plain and http", () => {
		assert.deepEqual(parse("first äöü\nsecond, line", "as=lines"), [{ line: "first äöü" }, { line: "second, line" }]);
		assert.deepEqual(parse("Windows\r\nline breaks", "as=lines"), [{ line: "Windows" }, { line: "line breaks" }]);
		// also if the text could be parsed
		for(const as of ["plain", "http"]) { assert.deepEqual(parse(CSV, "as="+as), [{ result: CSV }], as); }
	});

	//================================================================
	// The elements are returned as a flat list, or as a tree with children.
	//================================================================
	it("xml and xmltree", () => {
		assert.deepEqual(parse(XML, "as=xml"), XML_RECORDS);
		assert.deepEqual(parse(XML, "as=xmltree"), [{ ...XML_RECORDS[0], children: XML_RECORDS.slice(1).map(record => ({ ...record, children: [] })) }]);
	});

	//================================================================
	// HTML can be a flat list, a tree, or only the content of the tables.
	//================================================================
	it("html, htmltree and htmltables", () => {
		//-------------------------------------------
		// Flat List
		assert.deepEqual(parse(HTML, "as=html | filter tag=='h1' | keep key, text"), [{ key: "html.body.h1", text: "Hello" }]);

		//-------------------------------------------
		// Tree
		const [tree, ...others] = parse(HTML, "as=htmltree");
		assert.deepEqual(others, []);
		assert.deepEqual(tree.children.map(({ tag }) => tag), ["head", "body"]);
		assert.deepEqual(tree.children[1].children.map(({ tag }) => tag), ["h1", "table", "br"]);

		//-------------------------------------------
		// Tables
		// one record for every row, the row with the headers has no data
		assert.deepEqual(parse(HTML, "as=htmltables").map(({ data }) => data), [{}, { A: "1", B: "2" }]);
	});

	//================================================================
	// If the user has selected a format, the text has to be valid. Nothing is
	// guessed, there is an error and no records.
	//================================================================
	it("text that does not fit to the option: error, no records", () => {
		for(const [as, data] of [["json", '{"A": '], ["jsonlines", '{"A": 1}\n{"A": '], ["xml", "<a><b></a>"], ["xmltree", "text"]]) {
			const { messages, payload } = run(data, "as="+as);
			assert.deepEqual(payload[0].records, [], as);
			assert.deepEqual(messages.map(({ type }) => type), ["ERROR"], as);
		}
		assert.match(run('{"A": ', "as=json").messages[0].message, /^source direct: The data could not be parsed as 'json': /);
	});

	//================================================================
	// The result without the parameter is the same as with as=auto, for every type
	// of data.
	//================================================================
	it("auto is the default", () => {
		for(const data of [CSV, XML, '[{"A": 1}]', "any text", PEOPLE]) {
			assert.deepEqual(
				  run(data, "").payload[0].records
				, run(data, "as=auto").payload[0].records);
			assert.deepEqual(run(data, "").messages, run(data, "as=auto").messages);
		}
		assert.deepEqual(parse(CSV), CSV_RECORDS);
	});

	//================================================================
	// Also detects JSON with a byte order mark, line breaks or names without quotes.
	//================================================================
	it("auto detects JSON", () => {
		assert.deepEqual(parse('[{"A": 1}, {"A": 2}]'), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(parse('\uFEFF \n{"A": "x,y",\n"B": 2}\n'), [{ A: "x,y", B: 2 }]);
		assert.deepEqual(parse("{A: 'tolerant'}"), [{ A: "tolerant" }]);
		assert.deepEqual(parse("[]"), []);
		// same warning as for an array
		assert.match(run('[1, {"A": 1}]').messages[0].message, /1 value\(s\) have been ignored/);
	});

	//================================================================
	// Also detects CSV with the line breaks of Windows, missing values and another
	// separator.
	//================================================================
	it("auto detects CSV", () => {
		assert.deepEqual(parse("\uFEFF"+CSV.replaceAll("\n", "\r\n")+"\r\n"), CSV_RECORDS);
		assert.deepEqual(parse("A,B,C\n1,,3\n,2,\n"), [{ A: "1", B: null, C: "3" }, { A: null, B: "2", C: null }]);
		assert.deepEqual(parse("A;B\n1;2", "csvSeparator=';'"), [{ A: "1", B: "2" }]);
		assert.deepEqual(parse("A\tB\n1\t2\n3\t", "csvSeparator='\t'"), [{ A: "1", B: "2" }, { A: "3", B: null }]);
	});

	//================================================================
	// Detects XML, also if there are blanks in front of it.
	//================================================================
	it("auto detects XML", () => {
		assert.deepEqual(parse(XML), XML_RECORDS);
		assert.deepEqual(parse("\n  "+XML), XML_RECORDS);
	});

	//================================================================
	// Text that only looks like a known format must not be parsed. It is a single
	// record, and messages explain how to select the format.
	//================================================================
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

	//================================================================
	// If the user has selected plain, there is no reason for a warning.
	//================================================================
	it("no messages about the fallback if plain was selected", () => {
		assert.deepEqual(parse("just a text", "as=plain"), [{ result: "just a text" }]);
	});

	//================================================================
	// The method data() accepts all three types, and returns the same records for
	// them.
	//================================================================
	it("data() accepts objects, arrays and strings", () => {
		assert.deepEqual(parse({ A: 1 }), [{ A: 1 }]);
		assert.deepEqual(parse(PEOPLE), PEOPLE);
		assert.deepEqual(parse(CSV), CSV_RECORDS);
		assert.deepEqual(parse(JSON.stringify(PEOPLE)), PEOPLE);
	});

	//================================================================
	// Data that is not a string does not have to be parsed. The parameter has no
	// effect, for formats like csv a message says so.
	//================================================================
	it("objects and arrays are used as they are for every option", () => {
		for(const as of AS_OPTIONS) {
			const { messages, payload } = run(PEOPLE, "as="+as);
			assert.deepEqual(payload[0].records, PEOPLE, as);
			assert.deepEqual(messages.map(({ type }) => type), as.match(/^(auto|json|jsonlines)$/) ? [] : ["INFO"], as);
		}
	});

	//================================================================
	// A string without any content is the same as no data at all.
	//================================================================
	it("empty string: same warning as without data", () => {
		for(const data of ["", " \n\t"]) {
			const { messages, payload } = run(data);
			assert.equal(payload[0].records.length, 0);
			assert.deepEqual(messages.map(({ type }) => type), ["WARNING"]);
			assert.match(messages[0].message, /There is no data/);
		}
	});

	//================================================================
	// Every source parses the string by itself. Limit and time frame work the same
	// as for an array.
	//================================================================
	it("a string can be used multiple times, with other options, limit and time frame", () => {
		//-------------------------------------------
		// Multiple Queries
		const result = new CFWQuery("| source direct | set VALUE=0 ; | source direct limit=1 ; | source direct as=lines").data(CSV).execute();
		assert.deepEqual(result.messages, [{ type: "INFO", message: "One or more sources have reached their fetch limit." }]);
		assert.deepEqual(result.payload.map(({ records }) => records), [
			  CSV_RECORDS.map(record => ({ ...record, VALUE: 0 }))
			, [CSV_RECORDS[0]]
			, CSV.split("\n").map(line => ({ line }))
		]);

		//-------------------------------------------
		// Time Frame
		const query = new CFWQuery("| source direct timefield=T | keep T").data("T,V\n1000,a\n2000,b\n3000,c").timeframe(1500, 2500);
		assert.deepEqual(getRecords(query), [{ T: "2000" }]);
	});

	//================================================================
	// Text that looks like a command is only data. It is not possible to change the
	// query with it.
	//================================================================
	it("the text is never a part of the query", () => {
		const evil = "' | source random records=50 #";
		assert.deepEqual(parse(evil, "as=plain"), [{ result: evil }]);
	});

	//================================================================
	// The option data of the editor accepts a string as well.
	//================================================================
	it("the editor passes a string to the query", async () => {
		const page = createPage();
		const result = await page.CFWQuery.createEditor(page.target, { query: "| source direct", data: CSV }).execute();
		assert.deepEqual(JSON.parse(JSON.stringify(result.payload[0].records)), CSV_RECORDS);
		assert.deepEqual([...page.target.querySelectorAll(".cfwq-editor-results tbody td")].map(cell => cell.textContent), ["Juno", "29", "Pan, the second", "68"]);
	});

	//================================================================
	// Compares the options in the manual page with the supported ones.
	//================================================================
	it("the manual describes all options", () => {
		const html = fs.readFileSync(new URL("../../docs/sources/source_direct.html", import.meta.url), "utf8");
		assert.deepEqual([...html.matchAll(/<li><b>([a-z]+):&nbsp;/g)].map(match => match[1]), AS_OPTIONS);
	});
});

/*****************************************************************************************************
 * Source web: loads data from a server. The tests use a server on this computer, and a page that
 * belongs to this server.
 *****************************************************************************************************/
describe("source web", () => {

	let server;
	before(async () => { server = await startMockServer(); });
	after(() => server.stop());

	/** Executes the query in a page that belongs to the server. */
	const run = (query, configure = () => {}) => {
		const page = createPage([], { url: server.url+"/app/index.html" });
		const cfwQuery = new page.CFWQuery(query);
		configure(cfwQuery);
		// objects of the page have other prototypes than the ones of the test
		return JSON.parse(JSON.stringify(cfwQuery.execute()));
	};
	const getRecords = (query, configure) => {
		const result = run(query, configure);
		assert.deepEqual(result.messages, []);
		assert.equal(result.success, true);
		return result.payload[0].records;
	};

	//================================================================
	// Loads JSON without the parameter as. Values in the response that are not
	// objects are no records.
	//================================================================
	it("json is the default, values that are not objects are ignored", () => {
		assert.deepEqual(getRecords("| source web url='/people.json'"), [{ NAME: "Aurora", VALUE: 42, TIME: 1000 }, { NAME: "Hera", VALUE: 7, TIME: 5000 }]);
		assert.deepEqual(getRecords("| source web url='/object.json'"), [{ NAME: "Single" }]);
	});

	//================================================================
	// Relative addresses start from the address of the page, like in every website.
	//================================================================
	it("relative and absolute addresses", () => {
		assert.equal(getRecords("| source web url='../people.json'").length, 2);
		assert.equal(getRecords("| source web url='"+server.url+"/people.json'").length, 2);
	});

	//================================================================
	// The formats that are made of simple text.
	//================================================================
	it("jsonlines, csv, lines, plain", () => {
		assert.deepEqual(getRecords("| source web as=jsonlines url='/lines.json'"), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(getRecords("| source web as=csv csvSeparator=';' url='/people.csv'").map(record => record.NAME), ["Aurora; the first", "Hera"]);
		assert.deepEqual(getRecords("| source web as=lines url='/plain.txt'"), [{ line: "first line äöü" }, { line: "second line" }]);
		assert.deepEqual(getRecords("| source web as=plain url='/plain.txt'"), [{ result: "first line äöü\nsecond line" }]);
	});

	//================================================================
	// The elements of a response with XML, as a flat list and as a tree.
	//================================================================
	it("xml and xmltree", () => {
		const flat = getRecords("| source web as=xml url='/people.xml'");
		assert.deepEqual(flat.filter(record => record.tag === "person").map(record => record.text), ["Aurora", "Hera"]);
		const tree = getRecords("| source web as=xmltree url='/people.xml'");
		assert.equal(tree.length, 1);
		assert.equal(tree[0].children.length, 2);
	});

	//================================================================
	// The elements of a response with HTML, as a flat list, as a tree and as the
	// rows of its tables.
	//================================================================
	it("html, htmltree and htmltables", () => {
		//-------------------------------------------
		// Flat List and Tree
		const flat = getRecords("| source web as=html url='/page.html'");
		assert.equal(flat.find(record => record.tag === "h1").text, "Hello");
		assert.ok(getRecords("| source web as=htmltree url='/page.html'").length > 0);

		//-------------------------------------------
		// Tables
		const tables = getRecords("| source web as=htmltables url='/page.html'");
		// one record for every row, the row with the headers has no data
		assert.equal(tables.length, 2);
		assert.deepEqual(tables.map(record => record.data), [{}, { A: "1", B: "2" }]);
	});

	//================================================================
	// Returns the response itself. A status like 404 is then a normal result and not
	// a problem.
	//================================================================
	it("http: status, headers and body", () => {
		const [record] = getRecords("| source web as=http url='/missing'");
		assert.equal(record.status, 404);
		assert.equal(record.body, '{"error": "not found"}');
		assert.equal(record.url, server.url+"/missing");
		assert.equal(record.headers["x-test"], "yes");
		assert.ok(record.duration >= 0);
	});

	//================================================================
	// Sends a request with a body. The server returns what it has received.
	//================================================================
	it("POST with body and headers", () => {
		const [record] = getRecords("| source web method=POST url='/echo' headers={'Content-Type': 'application/json', 'X-Custom': 'abc'} body='{\"a\": 1}'");
		assert.equal(record.METHOD, "POST");
		assert.equal(record.BODY, '{"a": 1}');
		assert.equal(record.HEADERS["content-type"], "application/json");
		assert.equal(record.HEADERS["x-custom"], "abc");
	});

	//================================================================
	// The username and password are sent in a header. Letters like é have to be
	// encoded in the right way.
	//================================================================
	it("basic authentication, also as basic_header", () => {
		for(const auth of ["", "auth=basic", "auth='basic_header'"]) {
			const [record] = getRecords("| source web url='/echo' "+auth+" username='me' password='sécret'");
			assert.equal(Buffer.from(record.HEADERS.authorization.replace("Basic ", ""), "base64").toString("utf8"), "me:sécret");
		}
	});

	//================================================================
	// Some types of authentication only work on a server. The query must say so,
	// instead of sending the password in another way.
	//================================================================
	it("authentication that is not possible in a browser: error, no request is sent", () => {
		for(const auth of ["digest", "ntlm", "kerberos"]) {
			const result = run("| source web url='/echo' auth="+auth+" username='me' password='x'");
			assert.equal(result.payload[0].records.length, 0);
			assert.match(result.messages[0].message, new RegExp("'"+auth+"' is not supported in a browser"));
			assert.equal(result.messages[0].type, "ERROR");
		}
	});

	//================================================================
	// Browsers refuse to set some headers. The request is sent without them, and a
	// warning has their names.
	//================================================================
	it("headers that a browser does not permit: warning", () => {
		const result = run("| source web url='/echo' headers={'User-Agent': 'x', 'X-Custom': 'abc'}");
		assert.equal(result.payload[0].records[0].HEADERS["x-custom"], "abc");
		assert.match(result.messages[0].message, /The header 'user-agent' was ignored/);
	});

	//================================================================
	// A page can only read the response of another server if this server permits it.
	// Otherwise, a message has to explain the reason.
	//================================================================
	it("CORS: readable if the server permits it, message if not", () => {
		//-------------------------------------------
		// Server permits it
		const other = createPage([], { url: "http://example.test/" });
		const execute = path => JSON.parse(JSON.stringify(new other.CFWQuery("| source web url='"+server.url+path+"'").execute()));
		assert.deepEqual(execute("/permitted.json").payload[0].records, [{ A: "cors" }]);

		//-------------------------------------------
		// Server does not permit it
		const refused = execute("/people.json");
		assert.deepEqual(refused.payload[0].records, []);
		assert.ok(refused.messages.some(message => message.type === "WARNING" || message.type === "ERROR"));
		assert.ok(refused.messages.some(message => /CORS/.test(message.message)));
	});

	//================================================================
	// Problems with a request do not throw an exception. There is a message, or a
	// record with details about the response.
	//================================================================
	it("server that does not exist, response that is not valid", () => {
		//-------------------------------------------
		// Server cannot be reached
		const unreachable = run("| source web url='http://127.0.0.1:1/x'");
		assert.equal(unreachable.payload[0].records.length, 0);
		assert.ok(unreachable.messages.length > 0);

		//-------------------------------------------
		// Response is not valid
		const broken = run("| source web url='/broken.json'");
		assert.deepEqual(broken.payload[0].records.map(record => record.Key), ["Exception", "Status", "HTTPHeaders", "ResponseBody"]);
	});

	//================================================================
	// Only GET and POST are supported, and only the documented formats.
	//================================================================
	it("parameters: wrong method, unknown type", () => {
		assert.match(run("| source web url='/echo' method=DELETE").messages[0].message, /Method must be either GET or POST/);
		assert.match(run("| source web url='/echo' as=unknown").messages[0].message, /as='unknown' is not supported/);
	});

	//================================================================
	// Only the records inside of the time frame are returned.
	//================================================================
	it("filters by time", () => {
		const records = getRecords("| source web url='/people.json' timefield=TIME", query => query.timeframe({ earliest: 4000, latest: 6000 }));
		assert.deepEqual(records.map(record => record.NAME), ["Hera"]);
	});

	//================================================================
	// Sends one request for every value of the parameter each, and returns the
	// records of all responses.
	//================================================================
	it("each: one request for every value", () => {
		assert.deepEqual(getRecords("| source web each=['/people.json', '/object.json'] url=sourceEach()").map(record => record.NAME), ["Aurora", "Hera", "Single"]);
	});

	//================================================================
	// Loads one page after the other until the response contains no next page. All
	// records are in the result.
	//================================================================
	it("pagination with sourceWebResponse()", () => {
		const records = getRecords(`
| source web
	url = "/page?nr="+sourcepage()
	pagination = true
	pageinitial = 1
	page = sourcepage() + 1
	pageend = contains(sourceWebResponse().body, '"NEXT":null')
	pagemax = 10`);
		assert.deepEqual(records.map(record => record.PAGE), [1, 2, 3]);
	});

	//================================================================
	// The condition for the last page can use the status. It is true after the first
	// request, so only one page is loaded.
	//================================================================
	it("sourceWebResponse() has the status of the last request", () => {
		const records = getRecords("| source web url='/page?nr='+sourcepage() pagination=true pageinitial=1 page=sourcepage()+1 pageend=(sourceWebResponse().status == 200) pagemax=5");
		assert.equal(records.length, 1);
	});

	//================================================================
	// The example of the manual and of the tab 'Web', with the server of the tests. The
	// next page is read from the response, until the last page does not contain one.
	//================================================================
	it("example 'Pagination check Response': sourcepage() and sourceWebResponse() load all pages", () => {
		//-------------------------------------------
		// Get the example
		const { examples } = openExamplePage().evaluate("EXAMPLE_TABS").find(({ name }) => name === "Web");
		const { query } = examples.find(({ name }) => name === "Pagination check Response");
		const local = query.replace("https://rickandmortyapi.com/", server.url+"/");
		assert.notEqual(local, query);

		//-------------------------------------------
		// All Pages
		const records = getRecords(local);
		assert.deepEqual(records.map(({ id }) => id), [1, 2, 3, 4, 5, 6]);
		assert.deepEqual(records[0], { id: 1, episode: "S01E01", name: "Name 1", air_date: "December 2, 2013" });

		//-------------------------------------------
		// Start with another page, or with one that does not exist
		assert.deepEqual(getRecords(local.replace("pageinitial = 1", "pageinitial = 3")).map(({ id }) => id), [5, 6]);
		assert.deepEqual(getRecords(local.replace("pageinitial = 1", "pageinitial = 4").replace(/\| unbox[\s\S]*/, "")), [{ error: "There is nothing here" }]);

		//-------------------------------------------
		// The manual contains the same query
		for(const file of ["functions/function_sourceWebResponse.html", "sources/source_web.html"]) {
			const manual = fs.readFileSync(new URL("../../docs/"+file, import.meta.url), "utf8").replaceAll("\r\n", "\n");
			assert.ok(manual.includes(query.substring(query.indexOf("| source"))), file);
		}
	});

	//================================================================
	// Requests are sent in another way by executeAsync(), but the records are the
	// same.
	//================================================================
	it("executeAsync() returns the same result", async () => {
		const page = createPage([], { url: server.url+"/" });
		const query = new page.CFWQuery("| source web url='/people.json'");
		const result = await query.executeAsync();
		assert.equal(result.payload[0].records.length, 2);
		assert.deepEqual(result.payload[0].records, query.execute().payload[0].records);
	});

	//================================================================
	// A slow and a fast query run at the same time. The fast one must not wait for
	// the slow one, and the page can do other things.
	//================================================================
	it("executeAsync() does not block the page while it waits for the response", async () => {
		//-------------------------------------------
		// Start both queries
		const page = createPage([], { url: server.url+"/" });
		let ticks = 0;
		const interval = setInterval(() => { ticks++; }, 10);
		const slow = new page.CFWQuery("| source web url='/slow?millis=400' | set B=param('b')").param("b", 1).executeAsync();
		const fast = await new page.CFWQuery("| source web url='/people.json'").executeAsync();

		//-------------------------------------------
		// Wait for the slow query
		const ticksOfFast = ticks;
		const result = await slow;
		clearInterval(interval);

		//-------------------------------------------
		// Check both results
		assert.equal(fast.payload[0].records.length, 2);
		assert.ok(ticks - ticksOfFast >= 5, "the slow query was still running when the fast one was finished: "+ticks+" - "+ticksOfFast);
		assert.equal(JSON.stringify(result.payload[0].records), '[{"A":"slow","B":1}]');
		assert.equal(result.messages.length, 0);
	});

	//================================================================
	// Executes different queries with both methods, also those with a problem.
	// Records and messages have to be the same.
	//================================================================
	it("executeAsync(): pages, status, body and problems are the same as with execute()", async () => {
		//-------------------------------------------
		// Queries
		const page = createPage([], { url: server.url+"/" });
		const QUERIES = [
			  "| source web url='/page?nr='+sourcepage() pagination=true pageinitial=1 page=sourcepage()+1 pageend=contains(sourceWebResponse().body, '\"NEXT\":null') pagemax=10"
			, "| source web as=http url='/missing' | keep status, body"
			, "| source web method=POST url='/echo' username='me' password='secret' headers={'X-Custom': 'abc', 'Host': 'not permitted'} body='text' | keep METHOD, BODY"
			, "| source web url='/broken.json'"
			, "| source web url='http://127.0.0.1:1/'"
			, "| source web url='/people.json' auth=digest username='me'"
			, "| source empty | set A=1 ;\n| source web url='/people.json' | mimic"
		];
		// a failed request has another text, defined by the browser. jsdom would keep the timer of a failed request for this time
		page.CFWQuery.setConfig("Query Time Limit", 5);

		//-------------------------------------------
		// Remove everything that depends on the time or on the browser
		const clean = result => JSON.parse(JSON.stringify(result, (key, value) => /millis|duration|time|^date$/i.test(key) ? null : value).replace(/duration[^,]*/gi, "").replace(/HTTP request:[^"]*/g, "").replace(/\w{3}, \d\d \w{3} \d{4} [\d:]+ GMT/g, ""));

		//-------------------------------------------
		// Compare the results of both methods
		const results = await Promise.all(QUERIES.map(query => new page.CFWQuery(query).executeAsync()));
		results.forEach((result, index) => {
			const expected = new page.CFWQuery(QUERIES[index]).execute();
			assert.deepEqual(clean(result.messages), clean(expected.messages), QUERIES[index]);
			assert.deepEqual(clean(result.payload.map(({ records }) => records)), clean(expected.payload.map(({ records }) => records)), QUERIES[index]);
		});

		//-------------------------------------------
		// Check single results
		assert.equal(results[0].payload[0].records.length, 3);
		assert.ok(results[4].messages.some(({ message }) => /CORS/.test(message)));
	});

	//================================================================
	// The server answers after eight seconds, but the limit is one second. The query
	// has to end with a message and without records.
	//================================================================
	it("executeAsync() stops waiting for a response after the 'Query Time Limit'", async () => {
		const page = createPage([], { url: server.url+"/" });
		page.CFWQuery.setConfig("Query Time Limit", 1);
		const start = Date.now();
		const result = await new page.CFWQuery("| source web url='/slow?millis=8000'").executeAsync();
		assert.ok(Date.now() - start < 6000);
		assert.ok(result.messages.length > 0);
		assert.equal(result.payload[0].records.length, 0);
	});
});

/*****************************************************************************************************
 * Source random: creates records with random values. The parameter type defines what they contain.
 *****************************************************************************************************/
describe("source random", () => {

	const RPG_CHARACTERS = "| source random records=100 type=rpgcharacters";
	const STATS = getRecords("| source random type=rpgstats").map(record => record.STAT);
	const FIELDS = ["NAME", "level", "rarity", "class", "rarityMultiplier", ...STATS, ...STATS.map(stat => "MATH_"+stat), "description", "strengths", "weaknesses"];

	//================================================================
	// The values of the stats must not be used as names of the fields. Every record
	// needs the same fields in the same order.
	//================================================================
	it("type=rpgcharacters: the names of the stats are the fields, and not their values", () => {
		//-------------------------------------------
		// Check the number of stats
		assert.equal(STATS.length, 74);

		//-------------------------------------------
		// Check the fields of the result
		const result = new CFWQuery(RPG_CHARACTERS).execute();
		assert.deepEqual(result.messages, []);
		const [{ records, detectedFields }] = result.payload;
		assert.equal(records.length, 100);
		assert.deepEqual(detectedFields, FIELDS);

		//-------------------------------------------
		// Check the fields of every record
		for(const record of records) {
			assert.deepEqual(Object.keys(record), FIELDS);
			for(const stat of STATS) {
				assert.ok(Number.isInteger(record[stat]) && record[stat] > 0, stat+": "+record[stat]);
				assert.match(record["MATH_"+stat], /^round\(.+ \* rarity\.multiplier\)$/);
			}
		}
	});

	//================================================================
	// Shows the records in a table, and checks that the values are in the right
	// columns.
	//================================================================
	it("type=rpgcharacters: every value is shown below the header it belongs to", () => {
		//-------------------------------------------
		// Check Header
		const page = createPage();
		const [{ records }] = new page.CFWQuery(RPG_CHARACTERS).execute(page.target).payload;
		assert.deepEqual([...page.target.querySelectorAll("thead th")].map(cell => cell.textContent), FIELDS);

		//-------------------------------------------
		// Check Rows
		const rows = [...page.target.querySelectorAll("tbody tr")];
		assert.ok(rows.length > 1);
		for(const [index, row] of rows.entries()) {
			assert.deepEqual([...row.children].map(cell => cell.textContent), FIELDS.map(field => String(records[index][field])));
		}
	});

	//================================================================
	// The countries are stored as text, the coordinates have to be numbers anyway.
	//================================================================
	it("type=countries: every country once, with all fields", () => {
		const records = getRecords("| source random type=countries");
		assert.equal(new Set(records.map(({ Country }) => Country)).size, records.length);
		assert.deepEqual(records.find(({ CountryCode }) => CountryCode === "CH"), {
			Country: "Switzerland", Capital: "Bern", CapitalLatitude: 46.92, CapitalLongitude: 7.47, CountryCode: "CH", Continent: "Europe"
		});
		for(const record of records) {
			assert.deepEqual(Object.values(record).map(value => typeof value), ["string", "string", "number", "number", "string", "string"], record.Country);
		}
	});

	//================================================================
	// Checks the names of the fields for all types. Names that contain other
	// characters than letters and numbers could be values.
	//================================================================
	it("no type has values as names of fields", () => {
		for(const type of ["default", "numbers", "arrays", "series", "stats", "trading", "tickets", "countries", "batchjobs", "rpgnames", "rpgcharacters", "rpgstats", "various"]) {
			const records = getRecords("| source random records=100 type="+type);
			assert.ok(records.length > 0, type);
			for(const field of new Set(records.flatMap(record => Object.keys(record)))) { assert.match(field, /^[A-Za-z][\w ]*$/, type); }
		}
	});
});

/*****************************************************************************************************
 * Unusual input that has to work with multiple sources.
 *****************************************************************************************************/
describe("sources: special cases", () => {

	//================================================================
	// Text cannot be split without a separator. The default is used instead of an
	// endless loop.
	//================================================================
	it("an empty separator for CSV ends with a result", () => {
		assert.deepEqual(getRecords("| source csv separator='' data='A,B\n1,2'"), [{ A: "1", B: "2" }]);
	});

	//================================================================
	// This name has a special meaning in JavaScript. Data with this name must not
	// have an effect on other objects.
	//================================================================
	it("a field with the name __proto__ is a normal field", () => {
		//-------------------------------------------
		// Queries that use the name
		const text = '[{"__proto__": {"polluted": "yes"}, "A": 1}]';
		for(const query of [
				  new CFWQuery("| source json data='"+text+"' | set B=2 | sort A")
				, new CFWQuery("| source direct | set B=2 | sort A").data(JSON.parse(text))
				, new CFWQuery("| source empty | set __proto__='yes' A=1 B=2")
		]) {
			//-------------------------------------------
			// Check the record
			const [record] = getRecords(query);
			assert.equal(record.A, 1);
			assert.equal(record.B, 2);
			assert.ok(Object.hasOwn(record, "__proto__"));

			//-------------------------------------------
			// Check that no other object was changed
			assert.equal(Object.getPrototypeOf(record), Object.prototype);
			assert.equal({}.polluted, undefined);
			assert.equal(Object.hasOwn(Object.prototype, "polluted"), false);
		}
	});

	//================================================================
	// A parameter that is not known does not create an error, like in the original.
	//================================================================
	it("unknown parameters of a source are ignored", () => {
		assert.equal(getRecords("| source random records=2 unknown=5").length, 2);
	});
});
