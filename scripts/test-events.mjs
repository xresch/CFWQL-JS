/**************************************************************************************************************
 * Loaded by test.mjs in every process that executes tests, twice:
 *
 *   as --import:         writes the name of a test before it starts. This is done synchronously, so the name is
 *                        known even if the test blocks the process.
 *   as --test-reporter:  writes the results, one JSON object per line.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import { beforeEach } from "node:test";

/** Start of the lines that are meant for test.mjs, everything else is output of the tests. */
export const MARKER = "@@cfwquery-test ";

if(process.env.CFWQUERY_TEST_CHILD === "true") {
	beforeEach(context => { fs.writeSync(2, "\n"+MARKER+JSON.stringify({ started: context.fullName ?? context.name })+"\n"); });
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export default async function* report(source) {
	for await (const { type, data } of source) {
		if(type !== "test:pass" && type !== "test:fail") { continue; }
		const error = data.details?.error;
		const cause = error?.cause ?? error;
		yield "\n"+MARKER+JSON.stringify({
			  type: type === "test:pass" ? "passed" : "failed"
			, name: data.name
			, file: data.file
			, isSuite: data.details?.type === "suite"
			, isSkipped: data.skip !== undefined || data.todo !== undefined
			, millis: data.details?.duration_ms
			, failureType: error?.failureType
			, message: error === undefined ? undefined : String(cause?.message ?? cause)
			, stack: error === undefined ? undefined : String(cause?.stack ?? "")
		})+"\n";
	}
}
