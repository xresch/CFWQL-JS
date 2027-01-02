/**************************************************************************************************************
 * Tests for the public class CFWQuery: the examples of the specification, parameters, time frame,
 * executeAsync() and the hooks.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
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

/*****************************************************************************************************
 * The examples from the specification of the project: how a website creates a query, executes it and
 * shows the result.
 *****************************************************************************************************/
describe("examples of the specification", () => {

	//================================================================
	// Executes a query without a target: the result is returned as an object with
	// the messages, the records and the display settings.
	//================================================================
	it("basic call", () => {
		const result = new CFWQuery("| source text data = 'This is my text' | display as=table").execute();
		assert.equal(result.success, true);
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records, [{ part: "This is my text" }]);
		assert.equal(result.payload[0].displaySettings.as, "table");
	});

	//================================================================
	// Executes a query with a target: the result is returned and also shown on the
	// page. The target can be a jQuery object, a DOM element or a selector.
	//================================================================
	it("basic call with rendering: jQuery object, DOM element and selector", () => {
		const page = createPage();
		for(const target of [page.$("div"), page.target, "#target"]) {
			page.target.textContent = "";
			const result = new page.CFWQuery("| source text data = 'This is my text' | display as=table").execute(target);
			assert.equal(result.payload[0].resultCount, 1);
			assert.equal(page.target.querySelector("tbody td").textContent, "This is my text");
		}
	});

	//================================================================
	// Executes a query without showing anything, changes the result and shows it
	// afterwards with CFWQuery.render().
	//================================================================
	it("manual rendering", () => {
		const page = createPage();
		const result = new page.CFWQuery("| source text data = 'This is my text' | display as=table").execute();
		assert.equal(page.target.children.length, 0);
		result.payload[0].records.push({ part: "added by the developer" });
		page.CFWQuery.render(page.$("div"), result);
		assert.deepEqual([...page.target.querySelectorAll("tbody td")].map(cell => cell.textContent), ["This is my text", "added by the developer"]);
	});

	//================================================================
	// The method data() hands over an array to 'source direct', and the method
	// param() defines values that are read in the query with the function param().
	//================================================================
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

	//================================================================
	// Checks every part of the returned object: messages, globals, metadata, display
	// settings, detected fields and records.
	//================================================================
	it("structure of the result", () => {
		//-------------------------------------------
		// Execute a query with many settings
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

		//-------------------------------------------
		// Check Result
		assert.deepEqual(Object.keys(result), ["success", "messages", "payload"]);
		assert.equal(result.success, true);
		assert.equal(result.payload.length, 1);

		//-------------------------------------------
		// Check Payload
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

		//-------------------------------------------
		// Check Records
		for(const record of payload.records) {
			assert.deepEqual(Object.keys(record), ["FIRSTNAME", "LASTNAME", "VALUE", "_bgcolor", "_textcolor"]);
			assert.equal(record._bgcolor, "cfw-green");
			assert.equal(record._textcolor, "white");
		}

		//-------------------------------------------
		// Check Messages
		// every value is in exactly one message
		const values = result.messages.flatMap(({ message }) => message.split(" --- ").map(text => Number(text.replace("Value is: ", ""))));
		assert.deepEqual(values.sort((a, b) => a - b), payload.records.map(record => record.VALUE).filter(value => value > 0).sort((a, b) => a - b));
		assert.ok(result.messages.every(({ type }) => ["INFO", "SUCCESS", "WARNING", "ERROR"].includes(type)));
		assert.deepEqual(JSON.parse(JSON.stringify(result)), result, "the result only contains JSON");
	});
});

/*****************************************************************************************************
 * Parameters that are defined by the website with param() and params(), and how they are used in the
 * query: with the function param() and with placeholders like $name$.
 *****************************************************************************************************/
describe("parameters", () => {

	//================================================================
	// A value has the same type in the query as in JavaScript: text, numbers,
	// booleans, arrays and objects.
	//================================================================
	it("param() returns values with their type", () => {
		for(const value of ["text", 42, 1.5, true, false, [1, "a"], { a: 1 }]) {
			assert.deepEqual(getRecord(new CFWQuery("| source empty | set X=param('p')").param("p", value)).X, value);
		}
	});

	//================================================================
	// A value that looks like a part of a query is only text. It is not possible to
	// add commands to the query with a parameter.
	//================================================================
	it("param() never handles a value as a part of the query", () => {
		const evil = "' | source random records=50 #";
		assert.deepEqual(getRecords(new CFWQuery("| source empty | set X=param('p')").param("p", evil)), [{ X: evil }]);
	});

	//================================================================
	// Placeholders like $a$ are replaced with the value of the parameter. Without a
	// value, the default of the command paramdefaults is used.
	//================================================================
	it("placeholders are replaced with the value, defaults are used if there is none", () => {
		const query = "| paramdefaults a='default' b='default' | source empty | set A='$a$' B='$b$' C=param('a') D=param('b')";
		assert.deepEqual(getRecord(new CFWQuery(query).param("a", "mine")), { A: "mine", B: "default", C: "mine", D: "default" });
	});

	//================================================================
	// Defines multiple parameters at once with params(). If a parameter is defined
	// twice, the last value is used.
	//================================================================
	it("params(), the last value wins", () => {
		assert.deepEqual(getRecord(new CFWQuery("| source empty | set X=param(x) Y=param(y)").params({ x: 1, y: 2 }).param("x", 3)), { X: 3, Y: 2 });
	});

	//================================================================
	// The same query object is executed twice with another parameter, every
	// execution uses the current value.
	//================================================================
	it("a query can be executed multiple times with other values", () => {
		const query = new CFWQuery("| source direct | filter VALUE > param('min')").data(PEOPLE);
		assert.equal(query.param("min", 40).execute().payload[0].records.length, 3);
		assert.equal(query.param("min", 60).execute().payload[0].records.length, 2);
	});
});

/*****************************************************************************************************
 * The time frame of a query, which is set with the method timeframe() and read with the functions
 * earliest() and latest().
 *****************************************************************************************************/
describe("time frame", () => {

	const TIMES = "| source empty | set E=earliest() L=latest()";

	//================================================================
	// Without a call of timeframe(), the query uses the last 30 minutes until now.
	//================================================================
	it("the default are the last 30 minutes", () => {
		const { E, L } = getRecord(TIMES);
		// like in Java, both of them read the clock: there can be some milliseconds between them
		assert.ok(Math.abs(L - E - 30 * 60 * 1000) < 1000, String(L - E));
		assert.ok(Math.abs(Date.now() - L) < 5000);
	});

	//================================================================
	// An offset like "15-m" defines a time frame that ends now: tested with minutes,
	// hours and days.
	//================================================================
	it("offset", () => {
		for(const [offset, minutes] of [["15-m", 15], ["2-h", 120], ["1-d", 1440]]) {
			const { E, L } = getRecord(new CFWQuery(TIMES).timeframe({ offset }));
			// a day with a change to or from daylight saving time is one hour longer or shorter
			assert.ok(Math.abs((L - E) / 60000 - minutes) < (offset === "1-d" ? 60 : 0) + 1/60, offset);
		}
	});

	//================================================================
	// The time frame is defined by an object with two times. If only the latest time
	// is defined, the time frame starts 30 minutes earlier.
	//================================================================
	it("earliest and latest", () => {
		assert.deepEqual(getRecord(new CFWQuery(TIMES).timeframe({ earliest: 1000, latest: new Date(5000) })), { E: 1000, L: 5000 });
		assert.deepEqual(getRecord(new CFWQuery(TIMES).timeframe({ latest: 1e12 })), { E: 1e12 - 30 * 60 * 1000, L: 1e12 });
	});

	//================================================================
	// The time frame can also be inserted into the text of the query with the
	// placeholders $earliest$ and $latest$.
	//================================================================
	it("placeholders $earliest$ and $latest$", () => {
		assert.deepEqual(getRecord(new CFWQuery("| source empty | set E='$earliest$' L='$latest$'").timeframe({ earliest: 1000, latest: 5000 })), { E: "1000", L: "5000" });
	});

	//================================================================
	// The function earliest() formats the time in the time zone of the user, or in
	// UTC if its second parameter is true.
	//================================================================
	it("time zone of the client", () => {
		const query = "| source empty | set CLIENT=earliest('HH:mm') UTC=earliest('HH:mm', true)";
		assert.deepEqual(getRecord(new CFWQuery(query).timeframe({ earliest: 0, latest: 1, clientTimezoneOffset: -120 })), { CLIENT: "02:00", UTC: "00:00" });
	});

	//================================================================
	// Values that are not a time do not throw an exception: the query is not
	// successful and has an error message.
	//================================================================
	it("wrong values: error message", () => {
		for(const settings of [{ offset: "x" }, { earliest: "yesterday" }, { latest: NaN }]) {
			const result = new CFWQuery(TIMES).timeframe(settings).execute();
			assert.equal(result.success, false);
			assert.match(result.messages[0].message, /time frame/);
		}
	});

	/*****************************************************************************************************
	 * All types of values that are accepted by the method timeframe(): milliseconds, dates, objects of
	 * Moment.js, objects with settings and instances of CFWTimeframe.
	 *****************************************************************************************************/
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

		//================================================================
		// Two numbers are the earliest and the latest time. Also tested with zero,
		// negative numbers and decimals.
		//================================================================
		it("two times in milliseconds", () => {
			assert.deepEqual(execute(1000, 5000), { E: 1000, L: 5000 });
			assert.deepEqual(execute(0, 5000), { E: 0, L: 5000 }, "0 is a time too");
			assert.deepEqual(execute(-5000, 0), { E: -5000, L: 0 });
			assert.deepEqual(execute(1000.9, 5000.9), { E: 1000, L: 5000 });
		});

		//================================================================
		// Dates can be used instead of milliseconds, and both can be mixed.
		//================================================================
		it("two dates, or a date and milliseconds", () => {
			//-------------------------------------------
			// Prepare Times
			const [earliest, latest] = [new Date("2026-01-01T00:00:00Z"), new Date("2026-02-01T12:30:00Z")];
			const expected = { E: earliest.getTime(), L: latest.getTime() };

			//-------------------------------------------
			// Check all combinations
			assert.deepEqual(execute(earliest, latest), expected);
			assert.deepEqual(execute(earliest, latest.getTime()), expected);
			assert.deepEqual(execute(earliest.getTime(), latest), expected);
		});

		//================================================================
		// A date that comes from another window (for example an iframe) is not an
		// instance of the own class Date. It has to work anyway, the same as the objects
		// of Moment.js.
		//================================================================
		it("dates of another window and objects of Moment.js", () => {
			//-------------------------------------------
			// Create a date of another window
			const { window } = createPage(["moment"]);
			const other = new window.Date(1000);
			assert.equal(other instanceof Date, false);

			//-------------------------------------------
			// Use it as time frame
			assert.deepEqual(execute(other, new window.Date(5000)), { E: 1000, L: 5000 });
			assert.deepEqual(execute(window.moment(1000), window.moment(5000)), { E: 1000, L: 5000 });
			assert.deepEqual(execute({ earliest: window.moment(1000), latest: other }), { E: 1000, L: 1000 });
		});

		//================================================================
		// If only one time is defined, the other one gets a default: the time frame ends
		// now, or starts 30 minutes before the latest time.
		//================================================================
		it("only one of the times", () => {
			//-------------------------------------------
			// Only the earliest time
			const start = Date.now() - 90 * MINUTE;
			for(const args of [[start], [new Date(start)], [start, null], [start, undefined], [{ earliest: start }]]) {
				const { E, L } = execute(...args);
				assert.equal(E, start);
				assert.ok(Math.abs(Date.now() - L) < 5000);
			}

			//-------------------------------------------
			// Only the latest time
			assert.deepEqual(execute(null, 60 * MINUTE), { E: 30 * MINUTE, L: 60 * MINUTE });
		});

		//================================================================
		// All kinds of empty values are the same as the default time frame.
		//================================================================
		it("nothing: the last 30 minutes", () => {
			for(const args of [[], [null], [undefined], [null, null], [{}], [new CFWTimeframe()]]) { assertUntilNow(execute(...args), 30); }
		});

		//================================================================
		// The class CFWTimeframe can be used, whatever way it was created: with its
		// methods or from a text with JSON.
		//================================================================
		it("an instance of CFWTimeframe", () => {
			//-------------------------------------------
			// With an offset
			assertUntilNow(execute(new CFWTimeframe().setOffset(2, "h")), 120);
			assertUntilNow(execute(new CFWTimeframe('{"offset": "15-m"}')), 15);

			//-------------------------------------------
			// With fixed times
			assert.deepEqual(execute(new CFWTimeframe().setEarliest(1000).setLatest(new Date(5000))), { E: 1000, L: 5000 });
			assert.deepEqual(execute(new CFWTimeframe('{"earliest": 1000, "latest": 5000}')), { E: 1000, L: 5000 });
			assert.deepEqual(execute(new CFWTimeframe().setLatest(60 * MINUTE)), { E: 30 * MINUTE, L: 60 * MINUTE });

			//-------------------------------------------
			// Only with the earliest time
			const { E, L } = execute(new CFWTimeframe().setEarliest(1000));
			assert.equal(E, 1000);
			assert.ok(Math.abs(Date.now() - L) < 5000);
		});

		//================================================================
		// The query makes a copy of the CFWTimeframe: the query does not change it, and
		// later changes do not have an effect on the query.
		//================================================================
		it("an instance can be used multiple times, later changes have no effect on the query", () => {
			//-------------------------------------------
			// Use the instance for a query
			const timeframe = new CFWTimeframe().setEarliest(1000).setLatest(5000);
			const before = timeframe.toString();
			const first = new CFWQuery(TIMES).timeframe(timeframe);
			assert.deepEqual(getRecord(first), { E: 1000, L: 5000 });
			assert.equal(timeframe.toString(), before);

			//-------------------------------------------
			// Change the instance afterwards
			timeframe.setLatest(9000);
			assert.deepEqual(getRecord(first), { E: 1000, L: 5000 });
			assert.deepEqual(execute(timeframe), { E: 1000, L: 9000 });
		});

		//================================================================
		// The time zone defined in a CFWTimeframe is used for the time of the client.
		// Without a definition, it is the time zone of the browser.
		//================================================================
		it("time zone of an instance: the one of the browser if it is not defined", () => {
			const query = "| source empty | set CLIENT=earliest('HH:mm')";
			const getClient = (...time) => getRecord(new CFWQuery(query).timeframe(...time)).CLIENT;
			assert.equal(getClient(new CFWTimeframe('{"earliest": 0, "latest": 1, "clientTimezoneOffset": -120}')), "02:00");
			assert.equal(getClient(new CFWTimeframe('{"earliest": 0, "latest": 1, "clientTimezoneOffset": 0}')), "00:00");
			assert.equal(getClient(new CFWTimeframe().setEarliest(0).setLatest(1)), getClient(0, 1));
		});

		//================================================================
		// The method timeframe() can be called in a chain and multiple times. Only the
		// last call counts, and it replaces everything of the calls before.
		//================================================================
		it("returns the query, the last call wins and nothing of the previous one is left", () => {
			const query = new CFWQuery(TIMES);
			assert.equal(query.timeframe(1, 2), query);
			assert.deepEqual(getRecord(query.timeframe({ offset: "1-h" }).timeframe(new CFWTimeframe().setOffset(1, "d")).timeframe(new Date(1000), new Date(5000))), { E: 1000, L: 5000 });
			assertUntilNow(getRecord(query.timeframe({ offset: "1-h" })), 60);
		});

		//================================================================
		// A time frame made of dates also works for the placeholders and for a source
		// that filters its records by time.
		//================================================================
		it("placeholders and sources use it too", () => {
			//-------------------------------------------
			// Placeholders
			assert.deepEqual(getRecord(new CFWQuery("| source empty | set E='$earliest$' L='$latest$'").timeframe(new Date(1000), new Date(5000))), { E: "1000", L: "5000" });

			//-------------------------------------------
			// Source with a field for the time
			const data = [{ T: 1000 }, { T: 2000 }, { T: 3000 }];
			assert.deepEqual(getRecords(new CFWQuery("| source direct timefield=T | keep T").data(data).timeframe(1500, 2500)), [{ T: 2000 }]);
		});

		//================================================================
		// Values that are not a valid time create an error message, a value of a wrong
		// type throws an exception.
		//================================================================
		it("wrong values", () => {
			//-------------------------------------------
			// Error message in the result
			for(const args of [["yesterday", "today"], [NaN, 5000], [1000, NaN], [new Date("x"), new Date()], [1000, {}], [{ offset: "1-h" }, 5000]]) {
				const result = new CFWQuery(TIMES).timeframe(...args).execute();
				assert.equal(result.success, false);
				assert.match(result.messages[0].message, /time frame needs a Date or a number/);
			}

			//-------------------------------------------
			// Exception
			for(const value of ["2-h", "", true]) { assert.throws(() => new CFWQuery(TIMES).timeframe(value), /TypeError|time frame has to be defined/); }
		});

		//================================================================
		// Executes the code of the chapter "Set the Time Frame" in the README, and
		// checks that every example uses the time frame that is described there.
		//================================================================
		it("the examples in README.md work", () => {
			//-------------------------------------------
			// Read the code from the README
			const readme = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
			const [, code] = /#### Set the Time Frame[\s\S]*?```js\r?\n([\s\S]*?)```/.exec(readme);

			//-------------------------------------------
			// Execute the code and remember the queries
			const queries = [];
			class RecordingQuery extends CFWQuery {
				execute() {
					queries.push(this);
					return super.execute();
				}
			}
			vm.runInNewContext(code, { CFWQuery: RecordingQuery });

			//-------------------------------------------
			// Get the time frame of every query
			const [millis, dates, untilNow, offset, january, ...objects] = queries.map(query => {
				assert.ok(getRecords(query).length > 0);
				query.queryString = TIMES;
				return getRecord(query);
			});

			//-------------------------------------------
			// Check the time frames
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

/*****************************************************************************************************
 * The methods execute() and executeAsync(): handling of mistakes, of the target and of multiple
 * queries at the same time. Both methods have to return the same result.
 *****************************************************************************************************/
describe("execute", () => {

	//================================================================
	// The query can be an object with the field queryString. Every other type throws
	// an exception.
	//================================================================
	it("query as object, wrong types", () => {
		assert.equal(new CFWQuery({ queryString: "| source empty" }).execute().payload[0].records.length, 1);
		for(const value of [undefined, null, 5, {}, []]) { assert.throws(() => new CFWQuery(value), /has to be a string/); }
	});

	//================================================================
	// A query that cannot be parsed returns a result with an error, and with a table
	// that explains where the mistake is.
	//================================================================
	it("mistakes in the query: success is false, with details about the position", () => {
		const result = new CFWQuery("| source random | filter (").execute();
		assert.equal(result.success, false);
		assert.equal(result.messages[0].type, "ERROR");
		const details = Object.fromEntries(result.payload[0].records.map(record => [record.KEY, record.VALUE]));
		assert.equal(details["Query After Issue"], "(");
	});

	//================================================================
	// A missing quote at the end of the query must return an error, and must not end
	// in an endless loop.
	//================================================================
	it("a text that is not closed is a mistake, and does not block", () => {
		assert.equal(new CFWQuery("| source empty | set X=\"").execute().success, false);
	});

	//================================================================
	// A wrong target is reported immediately with an exception, the query is not
	// executed in vain.
	//================================================================
	it("target that does not exist: exception before anything is executed", () => {
		const page = createPage();
		assert.throws(() => new page.CFWQuery("| source empty").execute("#unknown"), /does not exist/);
	});

	//================================================================
	// Does the same as execute(), but starts after the page had time to update
	// itself.
	//================================================================
	it("executeAsync: same result, shows it in the element", async () => {
		//-------------------------------------------
		// Start the query
		const page = createPage();
		const query = new page.CFWQuery("| source direct | sort VALUE").data(PEOPLE);
		const promise = query.executeAsync(page.target);
		assert.equal(page.target.querySelector("tbody"), null, "the page can be updated before the query is executed");

		//-------------------------------------------
		// Check the result and the page
		const result = await promise;
		assert.deepEqual(result.payload[0].records, query.execute().payload[0].records);
		assert.equal(page.target.querySelectorAll("tbody tr").length, 5);
	});

	//================================================================
	// Two queries are started for the same target. Only the result of the last one
	// may be displayed.
	//================================================================
	it("executeAsync: the last call wins", async () => {
		const page = createPage();
		const first = new page.CFWQuery("| source text text='first'").executeAsync(page.target);
		const second = new page.CFWQuery("| source text text='second'").executeAsync(page.target);
		await Promise.all([first, second]);
		assert.match(page.target.textContent, /second/);
		assert.doesNotMatch(page.target.textContent, /first/);
	});

	//================================================================
	// A wrong target rejects the promise instead of throwing an exception.
	//================================================================
	it("executeAsync: a target that does not exist rejects the promise", async () => {
		const page = createPage();
		await assert.rejects(() => new page.CFWQuery("| source empty").executeAsync("#unknown"), /does not exist/);
	});

	//================================================================
	// Several queries are started at the same time, together with a direct call and
	// a query with a mistake. Every result must only contain its own data,
	// parameters and messages.
	//================================================================
	it("executeAsync: data and messages of queries that run at the same time are never mixed", async () => {
		//-------------------------------------------
		// Prepare Queries
		const { CFWContextRequest } = CFWQuery.internals;
		const before = CFWContextRequest.current;
		const create = number => new CFWQuery("| source direct | set P=param('p') | message [true, 'INFO', 'number '+P]").data([{ N: number }]).param("p", number);

		//-------------------------------------------
		// Start all queries
		const promises = [1, 2, 3].map(number => create(number).executeAsync());
		assert.equal(CFWContextRequest.current, before, "nothing is active while waiting");
		const direct = create(4).execute();
		const broken = new CFWQuery("| filter (").executeAsync();

		//-------------------------------------------
		// Check that every query has its own result
		const results = [...await Promise.all(promises), direct];
		results.forEach((result, index) => {
			assert.deepEqual(result.payload[0].records, [{ N: index+1, P: index+1 }]);
			assert.deepEqual(result.messages, [{ type: "INFO", message: "number "+(index+1) }]);
		});

		//-------------------------------------------
		// Check that nothing is left
		assert.equal((await broken).success, false);
		assert.equal(CFWContextRequest.current, before);
		assert.equal(CFWContextRequest.getAlertMap().size(), 0);
	});

	//================================================================
	// While a query with many records is running, the browser gets time in between.
	// A timer counts how many times something else could be done.
	//================================================================
	it("executeAsync: lets the page react while a query with many records is running", async () => {
		let ticks = 0;
		const interval = setInterval(() => { ticks++; }, 5);
		const result = await new CFWQuery("| source random records=50000 | set A=VALUE*2 | filter A >= 0 | set B=A+1 | set C=B+1 | set D=C+1").executeAsync();
		clearInterval(interval);
		assert.ok(result.payload[0].records.length > 0);
		assert.ok(ticks >= 3, ticks+" ticks");
	});

	//================================================================
	// Interrupts every command after each step (MAX_MILLIS = 0), and compares the
	// result with the one of execute(), which is never interrupted.
	//================================================================
	it("executeAsync: commands that are interrupted return the same result", async () => {
		//-------------------------------------------
		// Prepare data and commands
		const { Steps } = CFWQuery.internals;
		const data = Array.from({ length: 40 }, (value, i) => ({ NR: i, G: "g"+(i % 3), V: (i * 7) % 11, EMPTY: null, LIST: [i, i + 1], O: { X: i } }));
		const COMMANDS = ["aggregate BY=G S=sum(V)", "bollbands by=G field=V period=3", "changepoint by=G field=V", "crates by=V type=number step=3", "distinct G"
			, "each [NR, V]", "filter V > 4", "formatfield V=prefix,'x'", "forwardfill by=G EMPTY", "hide G", "if V > 5 | set BIG=true | else | set BIG=false | end", "index I=0"
			, "keep NR, V", "maparrays LIST", "message [NR == 39, 'INFO', 'last']", "message 'x' | nomessage", "move V before=NR", "movavg by=G field=V period=3", "movdiff by=G field=V period=3"
			, "movstdev by=G field=V period=3", "nullto value=0", "outlier by=G field=V", "percentiles by=G V", "record [99, 'new']", "remove V", "rename V=W", "renameusefirst", "rsi by=G field=V period=3"
			, "set V=V*2", "skip first=3 last=2", "sort V, NR reverse=true", "stats by=G avg(V) sum(NR)", "statsmatrix column=G row=V count(NR)", "tail 5", "top 5", "topn 5 V", "unbox O replace=true", "undefinedto value=1 fields=[Z]"];
		const run = query => new CFWQuery(query).data(data);

		//-------------------------------------------
		// Interrupt after every step
		const before = Steps.MAX_MILLIS;
		Steps.MAX_MILLIS = 0;
		try {
			//-------------------------------------------
			// Compare the results of every command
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

	//================================================================
	// A hook can execute another query while a query is running. The data and
	// messages of the inner and the outer query must stay separated.
	//================================================================
	it("a query executed by a hook has its own data and messages", () => {
		//-------------------------------------------
		// Hook that executes a query
		let inner = null;
		CFWQuery.setHooks({ file: () => {
			inner = new CFWQuery("| source direct | message [true, 'INFO', 'inner']").data([{ A: "inner" }]).execute();
			return "content";
		} });
		try {
			//-------------------------------------------
			// Execute the outer query
			const outer = new CFWQuery("| source empty | set X=fileString(1) | source direct | message [true, 'INFO', 'outer']").data([{ A: "outer" }]).execute();

			//-------------------------------------------
			// Check both results
			assert.deepEqual(inner.payload[0].records, [{ A: "inner" }]);
			assert.deepEqual(inner.messages.map(({ message }) => message), ["inner"]);
			assert.deepEqual(outer.payload[0].records, [{ X: "content", _source: "direct" }, { A: "outer" }]);
			assert.deepEqual(outer.messages.map(({ message }) => message), ["outer"]);
		}finally {
			CFWQuery.setHooks({ file: null });
		}
	});

	//================================================================
	// jQuery, Chart.js and all others are only needed to show a result, but not to
	// execute a query.
	//================================================================
	it("executing does not need any library", () => {
		const page = createPage([]);
		assert.equal(new page.CFWQuery("| source random records=3 | chart x=TIME y=VALUE").execute().payload[0].records.length, 3);
	});

	//================================================================
	// The method setConfig() refuses unknown settings and wrong values. A changed
	// setting is used by the next query.
	//================================================================
	it("time limit and other settings", () => {
		assert.throws(() => CFWQuery.setConfig("unknown", 1), /Unknown setting/);
		assert.throws(() => CFWQuery.setConfig("Fetch Limit Default", 0), /whole number/);
		const page = createPage([]);
		page.CFWQuery.setConfig("Fetch Limit Default", 7);
		assert.equal(new page.CFWQuery("| source random records=20").execute().payload[0].records.length, 7);
	});
});

/*****************************************************************************************************
 * Hooks are functions of the website that provide what a browser does not have: files, stored
 * queries, credentials, users and permissions.
 *****************************************************************************************************/
describe("hooks", () => {

	const NONE = { file: null, excel: null, storedQuery: null, credentials: null, user: null, hasPermission: null, listFiles: null };
	afterEach(() => CFWQuery.setHooks(NONE));

	//================================================================
	// Functions that need a hook must say which one is missing. They return null,
	// and never invented data.
	//================================================================
	it("without a hook: error message with the name of the hook, no invented data", () => {
		//-------------------------------------------
		// Queries with the hook they need
		const queries = {
			  "| source empty | set X=fileString(1)": "file"
			, "| source empty | set X=fileJson(1)": "file"
			, "| source empty | set X=fileCSV(1)": "file"
			, "| source empty | set X=fileExcel(1)": "file"
			, "| source empty | set X=credentials('a')": "credentials"
			, "| source empty | set X=userdata()": "user"
			, "| stored query=1": "storedQuery"
		};

		//-------------------------------------------
		// Check the message and the value
		for(const [query, hook] of Object.entries(queries)) {
			const result = new CFWQuery(query).execute();
			assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes("the hook '"+hook+"'")), query+": "+JSON.stringify(result.messages));
			const value = result.payload[0].records[0]?.X ?? null;
			assert.ok(value === null || Object.values(value).every(entry => entry === null), query);
		}
	});

	//================================================================
	// The hook 'file' returns the content of a file, which is read by the functions
	// fileString(), fileCSV() and fileJson().
	//================================================================
	it("files", () => {
		//-------------------------------------------
		// Read files as text, CSV and JSON
		const files = { 1: "A;B\n1;x\n2;y", 2: '{"key": [1, 2]}' };
		CFWQuery.setHooks({ file: id => files[id] ?? null });
		assert.equal(getRecord("| source empty | set X=fileString({id: 1, name: 'a.csv'})").X, files[1]);
		assert.deepEqual(getRecord("| source empty | set X=fileCSV(1, ';')").X.map(row => row.B), ["x", "y"]);
		assert.deepEqual(getRecord("| source empty | set X=fileJson(2)").X, { key: [1, 2] });

		//-------------------------------------------
		// CSV with the default separator
		CFWQuery.setHooks({ file: id => (id === 4) ? "A,B\n1,x" : files[id] ?? null });
		assert.deepEqual(getRecord("| source empty | set X=fileCSV(4)").X.map(row => row.B), ["x"], "the default separator is a comma");

		//-------------------------------------------
		// File that does not exist
		const missing = new CFWQuery("| source empty | set X=fileString(3)").execute();
		assert.equal(missing.payload[0].records[0].X, null);
		assert.match(missing.messages[0].message, /ID 3 could not be found/);
	});

	//================================================================
	// The hook 'excel' gets all parameters of the function fileExcel(), and its
	// records are returned.
	//================================================================
	it("excel files", () => {
		const calls = [];
		CFWQuery.setHooks({ excel: (...parameters) => { calls.push(parameters); return [{ A: 1 }, { A: 2 }]; } });
		assert.deepEqual(getRecord("| source empty | set X=fileExcel(5, 'Sheet', false)").X, [{ A: 1 }, { A: 2 }]);
		assert.deepEqual(calls, [[5, "Sheet", false]]);
	});

	//================================================================
	// The hook 'credentials' returns an account and a password. An unknown name is
	// an error, and the name must be a fixed text.
	//================================================================
	it("credentials", () => {
		CFWQuery.setHooks({ credentials: idOrName => (idOrName === "myCreds") ? { account: "me", password: "secret" } : null });
		assert.equal(getRecord("| source empty | set X=credentials('myCreds').password").X, "secret");
		assert.match(new CFWQuery("| source empty | set X=credentials('other')").execute().messages[0].message, /'other' could not be found/);
		assert.equal(new CFWQuery("| source empty | set X=credentials('my'+'Creds')").execute().success, false, "the name can't be dynamic");
	});

	//================================================================
	// The hook 'user' returns the current user, or the user with the given name.
	// Unknown users have no values.
	//================================================================
	it("user", () => {
		CFWQuery.setHooks({ user: name => (name === null) ? { id: 1, username: "current" } : (name === "hera") ? { id: 2, username: "hera" } : null });
		const record = getRecord("| source empty | set A=userdata().username B=userdata('hera').id C=userdata('unknown').id");
		assert.deepEqual(record, { A: "current", B: 2, C: null });
	});

	//================================================================
	// The hook 'hasPermission' decides if the source web can be used. Without the
	// permission, no request may be sent.
	//================================================================
	it("permissions", () => {
		//-------------------------------------------
		// Page that counts the requests
		const page = createPage([]);
		let requests = 0;
		page.window.XMLHttpRequest = class { constructor() { requests++; throw new Error("no requests in this test"); } };
		const query = "| source web url='https://example.test/data.json'";

		//-------------------------------------------
		// Without permission: error message
		const asked = [];
		page.CFWQuery.setHooks({ hasPermission: permission => { asked.push(permission); return false; } });
		const result = new page.CFWQuery(query).execute();
		assert.deepEqual([...new Set(asked)].sort(), ["Query: Admin", "Web Extensions"]);
		assert.equal(result.success, false);
		assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes("User does not have permission to use the source: web")), JSON.stringify(result.messages));
		// the payload only explains where in the query the mistake is
		assert.deepEqual([...result.payload].map(payload => [...payload.detectedFields].join()), ["KEY,VALUE"]);
		assert.equal(requests, 0, "no request is sent");

		//-------------------------------------------
		// With permission: the request is sent
		// one of both permissions is enough, the request is made
		for(const permitted of ["Query: Admin", "Web Extensions"]) {
			requests = 0;
			page.CFWQuery.setHooks({ hasPermission: permission => permission === permitted });
			new page.CFWQuery(query).execute();
			assert.equal(requests, 1, permitted);
		}
	});

	//================================================================
	// Mistakes in the definition of a hook throw an exception. A hook that returns a
	// promise is not supported and creates an error message.
	//================================================================
	it("unknown names, wrong types and promises", () => {
		assert.throws(() => CFWQuery.setHooks({ unknown: () => 1 }), /Unknown hook/);
		assert.throws(() => CFWQuery.setHooks({ file: "text" }), /has to be a function/);
		CFWQuery.setHooks({ file: async () => "text" });
		assert.match(new CFWQuery("| source empty | set X=fileString(1)").execute().messages[0].message, /returned a promise/);
	});
});
