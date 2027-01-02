/**************************************************************************************************************
 * The parts of JUnit and of the test classes of the Java project that are needed by the tests in test/java.
 *
 * There is no database: files and users are provided with the public hooks of CFWQuery, as a website does it.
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
import { CFW, CFWContextRequest, CFWQuery, JavaUtils, User } from "./cfwquery.js";

export { User };

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class Assertions {

	static counter = 0;

	/** Compares like Assertions.assertEquals() of JUnit: objects with equals(), everything else by value. */
	static assertEquals(expected, actual, message) {
		Assertions.counter++;
		if(expected == null && actual == null) { return; }
		if(expected != null && actual != null && JavaUtils.equals(expected, actual)) { return; }

		assert.fail((message ? message+" ==> " : "")+"expected: <"+expected+"> ("+typeof expected+") but was: <"+actual+"> ("+typeof actual+")");
	}

	static assertTrue(value, message) { Assertions.assertEquals(true, value, message); }
	static assertFalse(value, message) { Assertions.assertEquals(false, value, message); }
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class CFWTestUtils {

	static assertIsBetween(lowerInclusive, upperInclusive, checkThis) {
		Assertions.counter++;
		const value = JavaUtils.floatValue(checkThis);
		assert.ok(value >= lowerInclusive && value <= upperInclusive, "Number not in range: "+lowerInclusive+" to "+upperInclusive+", but was "+value);
	}

	static assertIsEither(checkThis, ...values) {
		Assertions.counter++;
		assert.ok(values.includes(checkThis), "Not either of the expected: "+values.join(",")+", but was "+checkThis);
	}
}

//#############################################################################################################
// Database
//#############################################################################################################
const files = new Map();
const users = [];

CFWQuery.setHooks({
	  file: id => files.get(Number(id)) ?? null
	, user: nameOrMail => users.find(user => user.username() === nameOrMail || user.email() === nameOrMail) ?? null
});

export class CFWDB {
	static transactionStart() { /* there is no database */ }
	static transactionRollback() { /* there is no database */ }
}

CFW.DB.transactionStart = CFWDB.transactionStart;
CFW.DB.transactionRollback = CFWDB.transactionRollback;
CFW.DB.StoredFile.createAndStoreData = (file, stream) => { files.set(file.id(), stream.content); };

export class DBTestMaster { }

export class CFWStoredFile {
	id(value) { if(value === undefined) { return this._id; } this._id = value; return this; }
	name(value) { if(value === undefined) { return this._name; } this._name = value; return this; }
}

export class StringBufferInputStream {
	constructor(content) { this.content = content; }
}

export class CFWSessionData {
	constructor(sessionID) { this.sessionID = sessionID; }
	setUser(user) { this.user = user; users.push(user); }
	getUser() { return this.user; }
}

//#############################################################################################################
// Files & Strings
//#############################################################################################################
const TESTDATA = "com.xresch.cfw.tests.features.query.testdata";
const testdataFolder = new URL("../testdata/", import.meta.url);
for(const filename of fs.readdirSync(testdataFolder)) {
	CFW.Files.addPackageResource(TESTDATA, filename, fs.readFileSync(new URL(filename, testdataFolder), "utf8"));
}

if(String.prototype.formatted === undefined) {
	Object.defineProperty(String.prototype, "formatted", { value: function(...values) {
		let index = 0;
		return this.replace(/%([sd%])/g, (placeholder, type) => (type === "%") ? "%" : String(values[index++]));
	} });
}

//#############################################################################################################
// Random numbers
//#############################################################################################################

// Tests use real random numbers, no test is treated differently. To repeat a run with the same numbers, the
// environment variable CFWQUERY_SEED can be set to a number, which then applies to every test.

/** Executes the function, Math.random() returns the numbers for the given start value (mulberry32). */
function runWithSeed(seed, func) {
	const original = Math.random;
	let state = seed;
	Math.random = () => {
		state = (state + 0x6D2B79F5) | 0;
		let value = Math.imul(state ^ (state >>> 15), 1 | state);
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
	try { func(); } finally { Math.random = original; }
}

/**************************************************************************************************************
 * Registers the methods of a test class. Like in JUnit, every method gets its own instance of the class.
 **************************************************************************************************************/
export function registerTests(testClass, { beforeAll = [], afterAll = [], tests }) {

	/*****************************************************************************************************
	 * All tests of the test class, with its methods for the preparation and the cleanup.
	 *****************************************************************************************************/
	describe(testClass.name, () => {
		before(() => { for(const name of beforeAll) { testClass[name](); } });
		after(() => { for(const name of afterAll) { testClass[name](); } });

		for(const name of tests) {
			//================================================================
			// Executes one method of the test class. If it fails, the messages of the query are
			// added to the error. A method without any assertion fails too.
			//================================================================
			it(testClass.name+"."+name, () => {
				CFWContextRequest.runWith(new CFWContextRequest(), () => {
					const countBefore = Assertions.counter;
					try {
						const seed = process.env.CFWQUERY_SEED;
						if(seed === undefined) { new testClass()[name](); }
						else { runWithSeed(Number(seed), () => new testClass()[name]()); }
					}catch(e) {
						const messages = CFWContextRequest.getAlertsAsJSONArray().toString();
						e.message += "\nMessages: "+messages.slice(0, 1500);
						throw e;
					}
					assert.ok(Assertions.counter > countBefore, "The test did not check anything.");
				});
			});
		}
	});
}
