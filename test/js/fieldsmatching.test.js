/**************************************************************************************************************
 * Tests for the functions fieldsMatching() and fields() as parameter of other commands. They have to know the
 * fields of all commands in front of them.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";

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

describe("fieldsMatching(): with other commands", () => {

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
