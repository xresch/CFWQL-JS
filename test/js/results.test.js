/**************************************************************************************************************
 * Tests for the commands that work with the results of previous queries.
 *
 * resultremove without names has to remove all previous results. The Java original iterates over the list it
 * removes from, see docs/PORTING.md.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";

/** Creates queries with the names r1, r2, r3 ..., each of them has one record with the field R. */
function createResults(count) {
	let query = "";
	for(let i = 1; i <= count; i++) {
		query += "| metadata name='r"+i+"' | source json data='[{\"R\": "+i+"}]';\n";
	}
	return query;
}

function execute(query) {
	const result = new CFWQuery(query).execute();
	assert.deepEqual(result.messages, []);
	assert.equal(result.success, true);
	return result.payload;
}

const names = payload => payload.map(result => result.metadata.name);
const LAST = "| metadata name='last' | source json data='[{\"R\": \"last\"}]'";

describe("results of previous queries", () => {

	for(const count of [1, 2, 3, 4]) {
		it("resultremove without names removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultremove");
			assert.deepEqual(names(payload), ["last"]);
			assert.deepEqual(payload[0].records, [{ R: "last" }]);
		});
	}

	it("resultremove with one name", () => {
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove 'r2'")), ["r1", "r3", "last"]);
	});

	it("resultremove with multiple names, neighbours included", () => {
		assert.deepEqual(names(execute(createResults(4)+LAST+" | resultremove 'r1' 'r2' 'r4'")), ["r3", "last"]);
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove ['r1', 'r2', 'r3']")), ["last"]);
	});

	it("resultremove ignores names that do not exist", () => {
		assert.deepEqual(names(execute(createResults(2)+LAST+" | resultremove 'unknown'")), ["r1", "r2", "last"]);
	});

	for(const count of [1, 2, 3]) {
		it("resultconcat merges and removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultconcat");
			assert.deepEqual(names(payload), ["last"]);
			assert.equal(payload[0].records.length, count + 1);
		});

		it("resultcopy keeps all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultcopy");
			assert.equal(payload.length, count + 1);
			assert.equal(payload.at(-1).records.length, count + 1);
		});
	}

	it("resultjoin and resultcompare only remove the two results they use", () => {
		const joined = execute(createResults(4)+"| metadata name='last' | resultjoin on=(R==R)");
		assert.deepEqual(names(joined), ["r1", "r2", "last"]);

		const compared = execute(createResults(4)+"| metadata name='last' | resultcompare by=[R]");
		assert.deepEqual(names(compared), ["r1", "r2", "last"]);
	});
});
