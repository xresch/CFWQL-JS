/**************************************************************************************************************
 * Tests for the public class CFWQuery: the examples of the specification, parameters, time frame,
 * executeAsync() and the hooks.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { afterEach, describe, it } from "node:test";
import vm from "node:vm";
import { CFWQuery } from "../support/cfwquery.js";
import { createPage } from "../support/page.js";
import { getRecord, getRecords, PEOPLE } from "../support/queries.js";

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

	it("a text that is not closed is a mistake, and does not block", () => {
		assert.equal(new CFWQuery("| source empty | set X=\"").execute().success, false);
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
