/**************************************************************************************************************
 * Tests for the source web and the function sourceWebResponse(), with a server on this computer.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { startMockServer } from "../support/mockServer.js";
import { createPage } from "../support/page.js";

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

	it("json is the default, values that are not objects are ignored", () => {
		assert.deepEqual(getRecords("| source web url='/people.json'"), [{ NAME: "Aurora", VALUE: 42, TIME: 1000 }, { NAME: "Hera", VALUE: 7, TIME: 5000 }]);
		assert.deepEqual(getRecords("| source web url='/object.json'"), [{ NAME: "Single" }]);
	});

	it("relative and absolute addresses", () => {
		assert.equal(getRecords("| source web url='../people.json'").length, 2);
		assert.equal(getRecords("| source web url='"+server.url+"/people.json'").length, 2);
	});

	it("jsonlines, csv, lines, plain", () => {
		assert.deepEqual(getRecords("| source web as=jsonlines url='/lines.json'"), [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(getRecords("| source web as=csv csvSeparator=';' url='/people.csv'").map(record => record.NAME), ["Aurora; the first", "Hera"]);
		assert.deepEqual(getRecords("| source web as=lines url='/plain.txt'"), [{ line: "first line äöü" }, { line: "second line" }]);
		assert.deepEqual(getRecords("| source web as=plain url='/plain.txt'"), [{ result: "first line äöü\nsecond line" }]);
	});

	it("xml and xmltree", () => {
		const flat = getRecords("| source web as=xml url='/people.xml'");
		assert.deepEqual(flat.filter(record => record.tag === "person").map(record => record.text), ["Aurora", "Hera"]);
		const tree = getRecords("| source web as=xmltree url='/people.xml'");
		assert.equal(tree.length, 1);
		assert.equal(tree[0].children.length, 2);
	});

	it("html, htmltree and htmltables", () => {
		const flat = getRecords("| source web as=html url='/page.html'");
		assert.equal(flat.find(record => record.tag === "h1").text, "Hello");
		assert.ok(getRecords("| source web as=htmltree url='/page.html'").length > 0);
		const tables = getRecords("| source web as=htmltables url='/page.html'");
		// one record for every row, the row with the headers has no data
		assert.equal(tables.length, 2);
		assert.deepEqual(tables.map(record => record.data), [{}, { A: "1", B: "2" }]);
	});

	it("http: status, headers and body", () => {
		const [record] = getRecords("| source web as=http url='/missing'");
		assert.equal(record.status, 404);
		assert.equal(record.body, '{"error": "not found"}');
		assert.equal(record.url, server.url+"/missing");
		assert.equal(record.headers["x-test"], "yes");
		assert.ok(record.duration >= 0);
	});

	it("POST with body and headers", () => {
		const [record] = getRecords("| source web method=POST url='/echo' headers={'Content-Type': 'application/json', 'X-Custom': 'abc'} body='{\"a\": 1}'");
		assert.equal(record.METHOD, "POST");
		assert.equal(record.BODY, '{"a": 1}');
		assert.equal(record.HEADERS["content-type"], "application/json");
		assert.equal(record.HEADERS["x-custom"], "abc");
	});

	it("basic authentication, also as basic_header", () => {
		for(const auth of ["", "auth=basic", "auth='basic_header'"]) {
			const [record] = getRecords("| source web url='/echo' "+auth+" username='me' password='sécret'");
			assert.equal(Buffer.from(record.HEADERS.authorization.replace("Basic ", ""), "base64").toString("utf8"), "me:sécret");
		}
	});

	it("authentication that is not possible in a browser: error, no request is sent", () => {
		for(const auth of ["digest", "ntlm", "kerberos"]) {
			const result = run("| source web url='/echo' auth="+auth+" username='me' password='x'");
			assert.equal(result.payload[0].records.length, 0);
			assert.match(result.messages[0].message, new RegExp("'"+auth+"' is not supported in a browser"));
			assert.equal(result.messages[0].type, "ERROR");
		}
	});

	it("headers that a browser does not permit: warning", () => {
		const result = run("| source web url='/echo' headers={'User-Agent': 'x', 'X-Custom': 'abc'}");
		assert.equal(result.payload[0].records[0].HEADERS["x-custom"], "abc");
		assert.match(result.messages[0].message, /The header 'user-agent' was ignored/);
	});

	it("CORS: readable if the server permits it, message if not", () => {
		const other = createPage([], { url: "http://example.test/" });
		const execute = path => JSON.parse(JSON.stringify(new other.CFWQuery("| source web url='"+server.url+path+"'").execute()));
		assert.deepEqual(execute("/permitted.json").payload[0].records, [{ A: "cors" }]);

		const refused = execute("/people.json");
		assert.deepEqual(refused.payload[0].records, []);
		assert.ok(refused.messages.some(message => message.type === "WARNING" || message.type === "ERROR"));
		assert.ok(refused.messages.some(message => /CORS/.test(message.message)));
	});

	it("server that does not exist, response that is not valid", () => {
		const unreachable = run("| source web url='http://127.0.0.1:1/x'");
		assert.equal(unreachable.payload[0].records.length, 0);
		assert.ok(unreachable.messages.length > 0);

		const broken = run("| source web url='/broken.json'");
		assert.deepEqual(broken.payload[0].records.map(record => record.Key), ["Exception", "Status", "HTTPHeaders", "ResponseBody"]);
	});

	it("parameters: wrong method, unknown type", () => {
		assert.match(run("| source web url='/echo' method=DELETE").messages[0].message, /Method must be either GET or POST/);
		assert.match(run("| source web url='/echo' as=unknown").messages[0].message, /as='unknown' is not supported/);
	});

	it("filters by time", () => {
		const records = getRecords("| source web url='/people.json' timefield=TIME", query => query.timeframe({ earliest: 4000, latest: 6000 }));
		assert.deepEqual(records.map(record => record.NAME), ["Hera"]);
	});

	it("each: one request for every value", () => {
		assert.deepEqual(getRecords("| source web each=['/people.json', '/object.json'] url=sourceEach()").map(record => record.NAME), ["Aurora", "Hera", "Single"]);
	});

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

	it("sourceWebResponse() has the status of the last request", () => {
		const records = getRecords("| source web url='/page?nr='+sourcepage() pagination=true pageinitial=1 page=sourcepage()+1 pageend=(sourceWebResponse().status == 200) pagemax=5");
		assert.equal(records.length, 1);
	});

	it("executeAsync() returns the same result", async () => {
		const page = createPage([], { url: server.url+"/" });
		const query = new page.CFWQuery("| source web url='/people.json'");
		const result = await query.executeAsync();
		assert.equal(result.payload[0].records.length, 2);
		assert.deepEqual(result.payload[0].records, query.execute().payload[0].records);
	});

	it("executeAsync() does not block the page while it waits for the response", async () => {
		const page = createPage([], { url: server.url+"/" });
		let ticks = 0;
		const interval = setInterval(() => { ticks++; }, 10);
		const slow = new page.CFWQuery("| source web url='/slow?millis=400' | set B=param('b')").param("b", 1).executeAsync();
		const fast = await new page.CFWQuery("| source web url='/people.json'").executeAsync();
		const ticksOfFast = ticks;
		const result = await slow;
		clearInterval(interval);
		assert.equal(fast.payload[0].records.length, 2);
		assert.ok(ticks - ticksOfFast >= 5, "the slow query was still running when the fast one was finished: "+ticks+" - "+ticksOfFast);
		assert.equal(JSON.stringify(result.payload[0].records), '[{"A":"slow","B":1}]');
		assert.equal(result.messages.length, 0);
	});

	it("executeAsync(): pages, status, body and problems are the same as with execute()", async () => {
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
		const clean = result => JSON.parse(JSON.stringify(result, (key, value) => /millis|duration|time|^date$/i.test(key) ? null : value).replace(/duration[^,]*/gi, "").replace(/HTTP request:[^"]*/g, "").replace(/\w{3}, \d\d \w{3} \d{4} [\d:]+ GMT/g, ""));
		const results = await Promise.all(QUERIES.map(query => new page.CFWQuery(query).executeAsync()));
		results.forEach((result, index) => {
			const expected = new page.CFWQuery(QUERIES[index]).execute();
			assert.deepEqual(clean(result.messages), clean(expected.messages), QUERIES[index]);
			assert.deepEqual(clean(result.payload.map(({ records }) => records)), clean(expected.payload.map(({ records }) => records)), QUERIES[index]);
		});
		assert.equal(results[0].payload[0].records.length, 3);
		assert.ok(results[4].messages.some(({ message }) => /CORS/.test(message)));
	});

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
