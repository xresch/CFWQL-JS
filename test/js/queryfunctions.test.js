/**************************************************************************************************************
 * Tests for the functions, also as parameter of commands, and for regular expressions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";
import { getRecord, getRecords } from "../support/queries.js";

/*****************************************************************************************************
 * Functions fieldsMatching() and fields(): they return the names of fields, so they have to know the
 * fields of all commands in front of them.
 *****************************************************************************************************/
describe("fieldsMatching(): with other commands", () => {

	const RECORDS = [
		  { NAME: "b", OLD_A: 1, OLD_B: 2, SUM: 3 }
		, { NAME: "a", OLD_A: 5, OLD_B: 6, SUM: 11 }
	];

	/** Returns the last result. */
	function execute(query, data = RECORDS) {
		const result = new CFWQuery(query).data(data).execute();
		assert.deepEqual(result.messages, []);
		assert.equal(result.success, true);
		return result.payload.at(-1);
	}

	// command >> visible columns, and fields of the records
	const ALL = ["NAME", "OLD_A", "OLD_B", "SUM"];
	const COMMANDS = {
		  "remove fieldsMatching('^OLD_')": [["NAME", "SUM"], ["NAME", "SUM"]]
		, "remove SUM fieldsMatching('_A', '_B')": [["NAME"], ["NAME"]]
		, "remove [SUM, 'OLD_A']": [["NAME", "OLD_B"], ["NAME", "OLD_B"]]
		, "keep NAME fieldsMatching('_B$')": [["NAME", "OLD_B"], ["NAME", "OLD_B"]]
		, "hide fieldsMatching('^OLD_')": [["NAME", "SUM"], ALL]
		, "hide fieldsMatching('.*') | unhide fieldsMatching('.*')": [[], ALL]
		, "hide OLD_A | unhide OLD_A": [["NAME", "OLD_B", "SUM", "OLD_A"], ALL]
		, "move before=NAME fieldsMatching('^OLD_')": [["OLD_A", "OLD_B", "NAME", "SUM"], ALL]
		, "move after=SUM fieldsMatching('^OLD_')": [["NAME", "SUM", "OLD_A", "OLD_B"], ALL]
		, "move after=NAME fieldsMatching('nothing')": [ALL, ALL]
		, "remove fieldsMatching('nothing')": [ALL, ALL]
		, "remove fields(NAME)": [["NAME"], ["NAME"]]
	};
	for(const [command, [columns, fields]] of Object.entries(COMMANDS)) {
		//================================================================
		// Executes one of the commands from the list above, and checks the visible
		// columns and the fields that are left in the records.
		//================================================================
		it(command, () => {
			const { detectedFields, records } = execute("| source direct | "+command);
			assert.deepEqual(detectedFields, columns);
			for(const record of records) { assert.deepEqual(Object.keys(record).sort(), [...fields].sort()); }
			assert.equal(records.length, 2);
		});
	}

	//================================================================
	// Commands that do not change the columns can use the function as well. The
	// result shows if the right fields were used.
	//================================================================
	it("sort, distinct and nullto", () => {
		assert.deepEqual(execute("| source direct | sort fieldsMatching('^NA')").records.map(({ NAME }) => NAME), ["a", "b"]);
		assert.equal(execute("| source direct | set SAME=1 | distinct fieldsMatching('^SAME')").records.length, 1);
		assert.deepEqual(execute("| source direct | nullto value='x' fields=fieldsMatching('^OLD')", [{ OLD_A: null, B: null }]).records, [{ OLD_A: "x", B: null }]);
	});

	//================================================================
	// Fields that are created, renamed or removed by a previous command have to be
	// considered, although they are not in the source.
	//================================================================
	it("knows the fields that are added, renamed and removed by previous commands", () => {
		//-------------------------------------------
		// Commands set, rename and remove
		const { detectedFields } = execute("| source direct | set NEW_1=1 NEW_2=2 | rename NEW_1=OTHER | remove OLD_A | keep fieldsMatching('^NEW', '^OLD', 'OTHER')");
		assert.deepEqual(detectedFields, ["NEW_2", "OLD_B", "OTHER"]);

		//-------------------------------------------
		// Fields that depend on the data
		assert.deepEqual(execute("| source direct | unbox O replace=true | remove fieldsMatching('^X')", [{ O: { X1: 1, X2: 2, Y: 3 } }]).records, [{ Y: 3 }]);
	});

	//================================================================
	// Fields that were hidden are visible again if their name matches. They are
	// added at the end of the columns.
	//================================================================
	it("unhide shows the fields that match again", () => {
		const { detectedFields } = execute("| source direct | hide SUM | set SUM_2=1 | unhide SUM fieldsMatching('^SUM')");
		assert.deepEqual(detectedFields, ["NAME", "OLD_A", "OLD_B", "SUM_2", "SUM"]);
	});

	//================================================================
	// The commands inside of if and else only get a part of the records. The
	// function has to work in every block.
	//================================================================
	it("in the blocks of if and else", () => {
		const { records } = execute("| source direct | set T1=1 | if NAME == 'a' | remove fieldsMatching('^OLD') | else | remove fieldsMatching('^T1') | end | sort NAME");
		assert.deepEqual(records.map(record => Object.keys(record)), [["NAME", "SUM", "T1"], ["NAME", "OLD_A", "OLD_B", "SUM"]]);
	});

	//================================================================
	// Compares two results, then removes, moves and formats columns by their names.
	// Many commands have to know the right fields for this query.
	//================================================================
	it("the example of the manual: compare two results", async () => {
		//-------------------------------------------
		// Query
		const query = `
| source random records=10000	# create random records
| keep FIRSTNAME, VALUE			# keep only specified fields
| stats	by=FIRSTNAME			# Create Statistics
		COUNT=count(VALUE)
		AVG=avg(VALUE)
		SUM=sum(VALUE)
; # ==== Start Second Query =====
# copies the commands from the first query to create another result
| mimic
; # ==== Start Third Query =====
| resultcompare 				# compare the two previous results
	by=FIRSTNAME
| sort "VALUE_%" reverse=true
| remove fieldsMatching("_Diff")
| move
	after="SUM_B"
	fieldsMatching("_%")
| fieldformat
	fieldsMatching("_A") = ['css', "background-color", "purple"]`;

		//-------------------------------------------
		// Check columns and formats, for both ways to execute
		const COLUMNS = ["FIRSTNAME", "COUNT_A", "COUNT_B", "AVG_A", "AVG_B", "SUM_A", "SUM_B", "COUNT_%", "AVG_%", "SUM_%"];
		for(const { payload: [{ detectedFields, records, displaySettings }] } of [new CFWQuery(query).execute(), await new CFWQuery(query).executeAsync()]) {
			assert.deepEqual(detectedFields, COLUMNS);
			assert.ok(records.length > 0);
			for(const record of records) { assert.deepEqual(Object.keys(record).filter(name => !COLUMNS.includes(name)), []); }
			for(const field of ["COUNT_A", "AVG_A", "SUM_A"]) { assert.match(JSON.stringify(displaySettings.fieldFormats[field]), /purple/); }
			assert.doesNotMatch(JSON.stringify(displaySettings.fieldFormats.SUM_B ?? null), /purple/);
		}
	});
});

/*****************************************************************************************************
 * Parameters of functions that are unusual, and could end in an endless loop or in a wrong value.
 *****************************************************************************************************/
describe("functions: special cases", () => {

	//================================================================
	// A size of zero or less cannot split an array. The array has to be returned as
	// a single part.
	//================================================================
	it("arraySplit: a size that would never end", () => {
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], 0)").X, [[1, 2, 3]]);
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], -5)").X, [[1, 2, 3]]);
	});

	//================================================================
	// The expression value(K).n reads a member of what the function returns. It must
	// be evaluated again for every record.
	//================================================================
	it("member access of a function result is evaluated for every record", () => {
		const data = [{ K: "a", a: { n: 1 }, b: { n: 2 } }, { K: "b", a: { n: 3 }, b: { n: 4 } }];
		const records = getRecords(new CFWQuery("| source direct | set X=value(K).n | keep X").data(data));
		assert.deepEqual(records, [{ X: 1 }, { X: 4 }]);
	});
});

/*****************************************************************************************************
 * Results of calculations, compared with the values that are mathematically correct.
 *****************************************************************************************************/
describe("calculations: correct results", () => {

	/** Returns the value of an expression. */
	const calculate = expression => getRecord("| source empty | set X="+expression).X;

	/** Checks a list of expressions and their results. */
	function checkAll(expected) {
		for(const [expression, result] of Object.entries(expected)) { assert.equal(calculate(expression), result, expression); }
	}

	//================================================================
	// With an even count, the median is the average of the two values in the middle.
	// It must not be rounded to the decimals of the values.
	//================================================================
	it("median: even count of values", () => {
		//-------------------------------------------
		// Arrays
		checkAll({
			  "median([1,2])": 1.5
			, "median([4,1,3,2])": 2.5
			, "median([-1,-2])": -1.5
			, "median([0.1,0.2])": 0.15
			, "median([2,4])": 3
			, "median([1,2,4])": 2
		});

		//-------------------------------------------
		// Aggregation
		const query = new CFWQuery("| source direct | stats M=median(V)").data([{ V: 10 }, { V: 1 }, { V: 2 }, { V: 0 }]);
		assert.deepEqual(getRecords(query), [{ M: 1.5 }]);
	});

	//================================================================
	// There is no average without any number. This is not the same as an average of
	// zero.
	//================================================================
	it("avg: no numbers", () => {
		checkAll({
			  "avg([])": null
			, "avg([null,null])": null
			, "avg(['a',true])": null
			, "avg([null,null], true)": 0
			, "avg([0,0])": 0
		});

		//-------------------------------------------
		// Aggregation, with one group that has no numbers
		const data = [{ G: "a", V: null }, { G: "b", V: 4 }, { G: "b", V: null }];
		assert.deepEqual(getRecords(new CFWQuery("| source direct | stats by=G X=avg(V) | sort G").data(data)), [{ G: "a", X: null }, { G: "b", X: 4 }]);
	});

	//================================================================
	// The precision is also used without an aggregation, for arrays, objects and
	// numbers.
	//================================================================
	it("avg: precision", () => {
		checkAll({
			  "avg([1,1,2])": 1.333
			, "avg([1,1,2], false, 6)": 1.333333
			, "avg([1,1,2], false, 1)": 1.3
			, "avg([1,2], false, 0)": 2
			, "avg([0.0001,0.0002], false, 5)": 0.00015
			, "avg([1,null,1], true, 5)": 0.66667
			, "avg(1.23456, false, 4)": 1.2346
		});

		const query = new CFWQuery("| source direct | set X=avg(O, false, 5) | keep X").data([{ O: { a: 1, b: 1, c: 2 } }, { O: { a: 2 } }]);
		assert.deepEqual(getRecords(query), [{ X: 1.33333 }, { X: 2 }]);
	});

	//================================================================
	// The precision is the number of digits after the decimal point, for large and
	// for very small numbers.
	//================================================================
	it("stdev: precision", () => {
		checkAll({
			  "stdev([1000000,2000000,4000000])": 1247219.129
			, "stdev([12345678,22345678,42345679], false, 3)": 12472191.735
			, "stdev([1000000000001,1000000000002,1000000000003])": 0.816
			, "stdev([0.0000001,0.0000002], false, 10)": 5e-8
			, "stdev([1,2,3,4], false, 8, false)": 1.29099445
			, "stdev([1,2,4], false, 0)": 1
			, "stdev([5,5,5])": 0
		});
	});

	//================================================================
	// The percentile is the value at the position count * percentile / 100, rounded
	// up. Rounding errors must not move it to the next value.
	//================================================================
	it("perc: position of the value", () => {
		const getPercentile = (count, percentile) => getRecords(new CFWQuery("| source direct | stats P=perc(V, "+percentile+")")
				.data(Array.from({ length: count }, (_, i) => ({ V: i + 1 }))))[0].P;

		//-------------------------------------------
		// All whole percentiles, calculated with whole numbers
		for(const count of [1, 7, 10, 25, 100]) {
			for(let percentile = 0; percentile <= 100; percentile++) {
				const position = Math.max(1, Math.floor((count * percentile + 99) / 100));
				assert.equal(getPercentile(count, percentile), position, percentile+"% of "+count);
			}
		}

		//-------------------------------------------
		// Percentiles with decimals, or out of range
		for(const [count, percentile, expected] of [[1000, 99.9, 999], [1000, 99.99, 1000], [1000, 99, 990], [200, 0.5, 1], [200, 2.5, 5], [10, 150, 10], [10, -5, 1]]) {
			assert.equal(getPercentile(count, percentile), expected, percentile+"% of "+count);
		}
		assert.equal(calculate("perc([1,2,3,4,5,6,7,8,9,10], 90.1)"), 10);
	});

	//================================================================
	// Times have 13 digits but only differ in the last ones. Rounding before the end
	// of the calculation would lose the differences.
	//================================================================
	it("corr: large numbers", () => {
		const time = Date.UTC(2026, 0, 1);
		const data = Array.from({ length: 50 }, (_, i) => ({ TIME: time + i * 60000, UP: i, DOWN: 1000000 - i * 0.5 }));
		const query = new CFWQuery("| source direct | stats A=corr(TIME, UP) B=corr(TIME, DOWN) C=corr(TIME, TIME)").data(data);
		assert.deepEqual(getRecords(query), [{ A: 1, B: -1, C: 1 }]);
	});

	//================================================================
	// Every record has its own arrays. Values of the records before must not have an
	// influence.
	//================================================================
	it("corr: arrays of multiple records", () => {
		const data = [{ A: [1,2,3], B: [1,2,3] }, { A: [1,2,3], B: [3,2,1] }, { A: [1,2,3], B: [2,4,6] }, { A: [1,2,3], B: [1,2,4] }];
		const records = getRecords(new CFWQuery("| source direct | set X=corr(A, B) | keep X").data(data));
		assert.deepEqual(records, [{ X: 1 }, { X: -1 }, { X: 1 }, { X: 0.981981 }]);
	});

	//================================================================
	// A pair is skipped if one of its values is missing. Without any pair, there is
	// no correlation.
	//================================================================
	it("corr: values that are not numbers", () => {
		//-------------------------------------------
		// Arrays
		checkAll({
			  "corr([1,2,null,4], [1,2,3,4])": 1
			, "corr([1,2,3,4], [2,4,'text',8])": 1
			, "corr([null,null], [1,2])": null
			, "corr([2,2,2], [1,2,3])": 0
		});

		//-------------------------------------------
		// Aggregation
		const data = [{ A: 1, B: 10 }, { A: null, B: 20 }, { A: 3, B: 30 }, { A: 4, B: null }, { A: 5, B: 50 }];
		assert.deepEqual(getRecords(new CFWQuery("| source direct | stats X=corr(A, B)").data(data)), [{ X: 1 }]);
	});

	//================================================================
	// Exponents can have decimals, or be negative. The result is null if there is no
	// such number, like for a division by zero.
	//================================================================
	it("operator ^", () => {
		checkAll({
			  "4 ^ 0.5": 2
			, "2 ^ 0.5": Math.SQRT2
			, "9 ^ 1.5": 27
			, "4 ^ -0.5": 0.5
			, "2 ^ -1": 0.5
			, "10 ^ -3": 0.001
			, "3 ^ -1": 1/3
			, "2 ^ 10": 1024
			, "1.5 ^ 2": 2.25
			, "5 ^ 0": 1
			, "0 ^ -1": null
			, "(-4) ^ 0.5": null
			, "(-2) ^ 3": -8
		});
	});

	//================================================================
	// Small results must not be rounded to zero. Large results keep all digits in
	// front of the decimal point.
	//================================================================
	it("operator /", () => {
		checkAll({
			  "1 / 3000": 1/3000
			, "1 / 3": 1/3
			, "2 / 3": 2/3
			, "1 / 1000000": 0.000001
			, "0.001 / 7": 0.001/7
			, "-1 / 8": -0.125
			, "6 / 2": 3
			, "1 / 3 * 3": 1
			, "2 / 3 * 3": 2
			, "0 / 5": 0
			, "1 / 0": null
			, "100000000000000000000 / 3 + ''": "33333333333333333333.333"
		});
	});
});

/*****************************************************************************************************
 * Functions earliest(), latest(), now() and timeformat(): a formatted time is in the time zone of the
 * browser, or in UTC if the parameter useUTC is true. The clock is stopped, and the client is two hours
 * ahead of UTC if nothing else is defined.
 *****************************************************************************************************/
describe("time functions: time zone and useUTC", () => {

	const NOW = Date.UTC(2026, 0, 15, 23, 30);
	const HOUR = 60 * 60 * 1000;

	// the same moment with every function, the parameters are added after the format
	const FUNCTIONS = {
		  earliest: (format, useUTC) => "earliest("+format+useUTC+")"
		, latest: (format, useUTC) => "latest("+format+useUTC+")"
		, now: (format, useUTC) => "now("+format+", 0, 'm'"+useUTC+")"
		, timeformat: (format, useUTC) => "timeformat("+format+", "+NOW+useUTC+")"
	};

	const timezone = process.env.TZ;

	beforeEach(() => mock.timers.enable({ apis: ["Date"], now: NOW }));
	afterEach(() => {
		mock.timers.reset();
		if(timezone === undefined) { delete process.env.TZ; }else { process.env.TZ = timezone; }
	});

	const evaluate = (expression, timeframe = { earliest: NOW, latest: NOW, clientTimezoneOffset: -120 }) =>
							getRecord(new CFWQuery("| source empty | set X="+expression).timeframe(timeframe)).X;

	//================================================================
	// Without the parameter, the time is formatted for the client, where the next day
	// has already started. Values that are not a boolean are ignored.
	//================================================================
	it("the default is the time zone of the client", () => {
		for(const create of Object.values(FUNCTIONS)) {
			for(const useUTC of ["", ", null", ", 'text'"]) {
				assert.equal(evaluate(create("'yyyy-MM-dd HH:mm Z'", useUTC)), "2026-01-16 01:30 +0200", create("...", useUTC));
			}
		}
	});

	//================================================================
	// The value can be a boolean or a text with a boolean.
	//================================================================
	it("useUTC: true is UTC, false is the time zone of the client", () => {
		for(const create of Object.values(FUNCTIONS)) {
			for(const useUTC of [", true", ", 'true'"]) { assert.equal(evaluate(create("'yyyy-MM-dd HH:mm Z'", useUTC)), "2026-01-15 23:30 +0000", create("...", useUTC)); }
			for(const useUTC of [", false", ", 'false'"]) { assert.equal(evaluate(create("'yyyy-MM-dd HH:mm Z'", useUTC)), "2026-01-16 01:30 +0200", create("...", useUTC)); }
		}
	});

	//================================================================
	// Milliseconds do not have a time zone, so the parameter has no effect. The
	// function timeformat() always needs a format.
	//================================================================
	it("without a format: milliseconds", () => {
		for(const name of ["earliest", "latest", "now"]) {
			assert.equal(evaluate(name+"()"), NOW);
			for(const useUTC of ["", ", false", ", true"]) { assert.equal(evaluate(FUNCTIONS[name]("null", useUTC)), NOW); }
		}
		assert.equal(evaluate("now(null, -1, 'h', true)"), NOW - HOUR);
	});

	//================================================================
	// The time is moved by the offset first, and is formatted afterwards.
	//================================================================
	it("now() with an offset", () => {
		assert.equal(evaluate("now('yyyy-MM-dd HH:mm', -1, 'd')"), "2026-01-15 01:30");
		assert.equal(evaluate("now('yyyy-MM-dd HH:mm', 3, 'h')"), "2026-01-16 04:30");
		assert.equal(evaluate("now('yyyy-MM-dd HH:mm', -1, 'd', true)"), "2026-01-14 23:30");
	});

	//================================================================
	// If the website does not define a time zone, it is the one of the browser. The
	// offset is the one of the formatted day, not the one of today: in Zurich, one
	// hour in winter and two hours in summer.
	//================================================================
	it("time zone of the browser, with daylight saving time", () => {
		process.env.TZ = "Europe/Zurich";
		const timeframe = { earliest: Date.UTC(2026, 0, 10, 10), latest: Date.UTC(2026, 6, 10, 10) };

		//-------------------------------------------
		// Winter
		assert.equal(evaluate("now('HH:mm Z')", timeframe), "00:30 +0100");
		assert.equal(evaluate("earliest('HH:mm Z')", timeframe), "11:00 +0100");
		assert.equal(evaluate("timeformat('HH:mm Z', earliest())", timeframe), "11:00 +0100");
		assert.equal(evaluate("'$earliest_h$'", timeframe), "11");

		//-------------------------------------------
		// Summer
		assert.equal(evaluate("latest('HH:mm Z')", timeframe), "12:00 +0200");
		assert.equal(evaluate("timeformat('HH:mm Z', latest())", timeframe), "12:00 +0200");
		assert.equal(evaluate("'$latest_h$'", timeframe), "12");

		//-------------------------------------------
		// UTC
		assert.equal(evaluate("latest('HH:mm Z', true)", timeframe), "10:00 +0000");
		assert.equal(evaluate("latest()", timeframe), timeframe.latest);
	});
});

/*****************************************************************************************************
 * The queries were written for Java, which has other regular expressions than JavaScript. The
 * results have to be the same.
 *****************************************************************************************************/
describe("regular expressions work like in Java", () => {

	const evaluate = expression => getRecord("| source empty | set X="+expression).X;

	//================================================================
	// The operator ~= searches the expression anywhere in the value.
	//================================================================
	it("~= is true if a part of the value matches", () => {
		assert.equal(evaluate("('Hello World' ~= 'World')"), true);
		assert.equal(evaluate("('Hello World' ~= '^World')"), false);
		assert.equal(evaluate("('Hello' ~= '(?i)hello')"), true);
	});

	//================================================================
	// In contrast to the operator ~=, the function matches() has to match from the
	// beginning to the end of the value.
	//================================================================
	it("matches() is only true if the whole value matches", () => {
		assert.equal(evaluate("matches('Hello World', 'World')"), false);
		assert.equal(evaluate("matches('Hello World', '.*World')"), true);
		assert.equal(evaluate("matches('Hello World', 'Hello')"), false);
		assert.equal(evaluate("matches('Hello', null)"), false);
	});

	//================================================================
	// Parts of the expression in brackets can be used in the replacement with $1 and
	// $2, and are returned by the function extract().
	//================================================================
	it("groups in replacements", () => {
		assert.equal(evaluate("replaceRegex('john smith', '(\\w+) (\\w+)', '$2 $1')"), "smith john");
		assert.equal(evaluate("extract('id=42;', 'id=([0-9]+);')"), "42");
	});

	//================================================================
	// Notations which only exist in Java are translated.
	//================================================================
	it("syntax that JavaScript does not have", () => {
		assert.equal(evaluate("replaceRegex('aaab', 'a++b', 'x')"), "x", "possessive quantifier");
		assert.equal(evaluate("replaceRegex('a1 b2', '\\p{Alpha}', '_')"), "_1 _2", "character class of Java");
		assert.equal(evaluate("replaceRegex('A.B', '\\Q.\\E', '-')"), "A-B", "quoted text");
	});

	//================================================================
	// Java only ignores the case of the letters A to Z. This port also does it for
	// other letters, the difference is documented.
	//================================================================
	it("difference: (?i) also ignores the case of letters like Ä", () => {
		assert.equal(evaluate("('ÄPFEL' ~= '(?i)äpfel')"), true);
	});

	//================================================================
	// An expression that is not valid creates an error message which explains the
	// mistake.
	//================================================================
	it("mistakes: message of the error", () => {
		const result = new CFWQuery("| source empty | filter 'a' ~= '(['").execute();
		assert.equal(result.messages[0].type, "ERROR");
		assert.match(result.messages[0].message, /Unclosed character class/);
	});
});

/*****************************************************************************************************
 * Defects of the original that are kept, because a change would change the results of existing
 * queries. These tests do not say that the behaviour is good: they make sure that docs/PORTING.md is
 * correct.
 *****************************************************************************************************/
describe("defects of the Java original that are kept: functions", () => {

	//================================================================
	// The function round() creates an error if the precision is null, instead of
	// using a default.
	//================================================================
	it("round: a precision that is not a number is an error", () => {
		const result = new CFWQuery("| source empty | set X=round(1.256, null)").execute();
		assert.equal(result.messages[0].type, "ERROR");
		assert.equal(getRecord("| source empty | set X=round(1.256, 2)").X, 1.26);
	});

	//================================================================
	// Truncating to the month or year returns the last day of the previous one,
	// instead of the first day of the current one.
	//================================================================
	it("timetruncate: the units M and y return the day before", () => {
		const time = Date.UTC(2026, 11, 28, 17);
		const truncate = unit => new Date(getRecord("| source empty | set X=timetruncate("+time+", '"+unit+"')").X).toISOString();
		assert.deepEqual([truncate("d"), truncate("M"), truncate("y")], ["2026-12-28T00:00:00.000Z", "2026-11-30T00:00:00.000Z", "2025-12-31T00:00:00.000Z"]);
	});

	//================================================================
	// The text '5' and the number 5 are not the same for the function nullif(), so
	// the text is returned.
	//================================================================
	it("nullif: values with different types are never the same", () => {
		assert.deepEqual(getRecord("| source empty | set A=nullif('5', 5) B=nullif(5, 5) C=nullif('5', '5')"), { A: "5", B: null, C: null });
	});
});
