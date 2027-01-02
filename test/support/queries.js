/**************************************************************************************************************
 * Data and functions to execute queries, used by multiple files with tests.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { CFWQuery } from "./cfwquery.js";

export const PEOPLE = [
	{"FIRSTNAME":"Juno","LASTNAME":"Jakobsson","VALUE":29,"INDEX":0}
	,{"FIRSTNAME":"Uranus","LASTNAME":"Bergqvist","VALUE":20,"INDEX":1}
	,{"FIRSTNAME":"Venus","LASTNAME":"Bergqvist","VALUE":46,"INDEX":2}
	,{"FIRSTNAME":"Minerva","LASTNAME":"Gustafsson","VALUE":68,"INDEX":3}
	,{"FIRSTNAME":"Pan","LASTNAME":"Jansson","VALUE":68,"INDEX":4}
];

/** Executes the query, there must not be any messages. */
export function getRecords(query) {
	const result = (typeof query === "string" ? new CFWQuery(query) : query).execute();
	assert.deepEqual(result.messages, []);
	assert.equal(result.success, true);
	return result.payload[0].records;
}
export const getRecord = query => getRecords(query)[0];
