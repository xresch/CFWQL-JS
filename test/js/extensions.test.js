/**************************************************************************************************************
 * Executes the examples of the chapter "Extend the Query Language" of the README: own sources, commands and
 * functions that are registered with the CFWQueryRegistry.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import fs from "node:fs";
import { it } from "node:test";
import { createPage } from "../support/page.js";

const readme = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8").replaceAll("\r\n", "\n");
const chapter = readme.split("\n## Extend the Query Language\n")[1].split("\n## ")[0];
const getBlocks = language => [...chapter.matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)].filter(block => block[1] === language).map(block => block[2]);

/** The objects of the page have other prototypes than the ones of the test. */
const copy = value => JSON.parse(JSON.stringify(value));

//================================================================
// Registers the source, the command and the function of the README. Executes
// them, and checks that they are also known by the editor and by the manual.
//================================================================
it("examples of the README for own sources, commands and functions", () => {

	//-------------------------------------------
	// Execute the code of the README
	const { window, CFWQuery } = createPage();
	for(const code of getBlocks("js")) { window.eval(code); }

	//-------------------------------------------
	// Execute the queries of the README
	const execute = query => {
		const { messages, payload } = copy(new CFWQuery(query).execute());
		return { messages, records: payload[0].records, fields: payload[0].detectedFields };
	};
	const [source, command, func] = getBlocks("").map(execute);
	const DOCUMENTATION = { TITLE: "Write documentation", STATUS: "open" };
	const BUILD = { TITLE: "Fix the build", STATUS: "done" };
	assert.deepEqual(source, { messages: [], records: [DOCUMENTATION], fields: ["TITLE", "STATUS"] });
	assert.deepEqual(command, { messages: [], records: [{ ...DOCUMENTATION, NR: 1 }, { ...BUILD, NR: 2 }], fields: ["TITLE", "STATUS", "NR"] });
	assert.deepEqual(func, { messages: [], records: [{ ...DOCUMENTATION, INITIAL: "W" }, { ...BUILD, INITIAL: "F" }], fields: ["TITLE", "STATUS", "INITIAL"] });

	//-------------------------------------------
	// Execute other queries, also with a mistake
	assert.deepEqual(execute("| source tasks status='a & b'").records, []);
	assert.deepEqual(execute("| source tasks | rownum").fields, ["TITLE", "STATUS", "ROW"]);
	assert.deepEqual(execute("| source tasks | rownumber 5").messages, [{ type: "ERROR", message: "rownumber: only the parameter 'name' is supported." }]);
	assert.equal(execute("| source empty | set A = initial()").records[0].A, null);

	//-------------------------------------------
	// Check the suggestions of the editor
	for(const [query, label] of [["| source tas", "tasks"], ["| rownu", "rownumber"], ["| set A=f:initia", "initial()"]]) {
		assert.ok(CFWQuery.CFWQueryEditor.getSuggestions(query, query.length).items.some(item => item.label === label), label);
	}

	//-------------------------------------------
	// Check the pages of the manual
	for(const [type, name, text] of [["SOURCE", "tasks", "Only read tasks with this status"], ["COMMAND", "rownumber", "Name of the new field"], ["FUNCTION", "initial", "The text or the name of a field"]]) {
		assert.ok(CFWQuery.CFWQueryManual.getPages().some(page => page.type === type && page.name === name), name);
		assert.ok(CFWQuery.CFWQueryManual.createPage(type, name).text().includes(text), name);
	}
});
