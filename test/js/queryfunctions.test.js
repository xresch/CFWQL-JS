/**************************************************************************************************************
 * Tests for the functions, also as parameter of commands, and for regular expressions.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";
import { getRecord, getRecords } from "../support/queries.js";

//#############################################################################################################
// Functions fieldsMatching() and fields(): they have to know the fields of all commands in front of them
//#############################################################################################################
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
		it(command, () => {
			const { detectedFields, records } = execute("| source direct | "+command);
			assert.deepEqual(detectedFields, columns);
			for(const record of records) { assert.deepEqual(Object.keys(record).sort(), [...fields].sort()); }
			assert.equal(records.length, 2);
		});
	}

	it("sort, distinct and nullto", () => {
		assert.deepEqual(execute("| source direct | sort fieldsMatching('^NA')").records.map(({ NAME }) => NAME), ["a", "b"]);
		assert.equal(execute("| source direct | set SAME=1 | distinct fieldsMatching('^SAME')").records.length, 1);
		assert.deepEqual(execute("| source direct | nullto value='x' fields=fieldsMatching('^OLD')", [{ OLD_A: null, B: null }]).records, [{ OLD_A: "x", B: null }]);
	});

	it("knows the fields that are added, renamed and removed by previous commands", () => {
		const { detectedFields } = execute("| source direct | set NEW_1=1 NEW_2=2 | rename NEW_1=OTHER | remove OLD_A | keep fieldsMatching('^NEW', '^OLD', 'OTHER')");
		assert.deepEqual(detectedFields, ["NEW_2", "OLD_B", "OTHER"]);
		assert.deepEqual(execute("| source direct | unbox O replace=true | remove fieldsMatching('^X')", [{ O: { X1: 1, X2: 2, Y: 3 } }]).records, [{ Y: 3 }]);
	});

	it("unhide shows the fields that match again", () => {
		const { detectedFields } = execute("| source direct | hide SUM | set SUM_2=1 | unhide SUM fieldsMatching('^SUM')");
		assert.deepEqual(detectedFields, ["NAME", "OLD_A", "OLD_B", "SUM_2", "SUM"]);
	});

	it("in the blocks of if and else", () => {
		const { records } = execute("| source direct | set T1=1 | if NAME == 'a' | remove fieldsMatching('^OLD') | else | remove fieldsMatching('^T1') | end | sort NAME");
		assert.deepEqual(records.map(record => Object.keys(record)), [["NAME", "SUM", "T1"], ["NAME", "OLD_A", "OLD_B", "SUM"]]);
	});

	it("the example of the manual: compare two results", async () => {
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

//#############################################################################################################
// Other Functions
//#############################################################################################################
describe("functions: special cases", () => {

	it("arraySplit: a size that would never end", () => {
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], 0)").X, [[1, 2, 3]]);
		assert.deepEqual(getRecord("| source empty | set X=arraySplit([1,2,3], -5)").X, [[1, 2, 3]]);
	});

	it("member access of a function result is evaluated for every record", () => {
		const data = [{ K: "a", a: { n: 1 }, b: { n: 2 } }, { K: "b", a: { n: 3 }, b: { n: 4 } }];
		const records = getRecords(new CFWQuery("| source direct | set X=value(K).n | keep X").data(data));
		assert.deepEqual(records, [{ X: 1 }, { X: 4 }]);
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
// Defects of the original that are kept, because a change would change the results of existing queries. These
// tests do not say that the behaviour is good: they make sure that docs/PORTING.md is correct.
//#############################################################################################################
describe("defects of the Java original that are kept: functions", () => {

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
});
