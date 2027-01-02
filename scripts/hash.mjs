/**************************************************************************************************************
 * Hashes that prove that a test report belongs to the current build and to the current tests.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/** Everything that is created by scripts/build.mjs. */
export const BUILD_FILES = ["dist/cfwquery-core.js", "dist/cfwquery-manual.js", "dist/cfwquery-bundle.js", "dist/cfwquery.css"];

/**************************************************************************************************************
 * One hash for multiple files.
 *
 * @param files paths, relative to the root
 **************************************************************************************************************/
function hashFiles(root, files) {
	const result = crypto.createHash("sha256");
	for(const file of [...files].sort()) {
		result.update(file+"\n"+crypto.createHash("sha256").update(fs.readFileSync(path.join(root, file))).digest("hex")+"\n");
	}
	return result.digest("hex");
}

/**************************************************************************************************************
 * @param root the folder queryJS
 **************************************************************************************************************/
export function hashBuild(root) { return hashFiles(root, BUILD_FILES); }

/**************************************************************************************************************
 * One hash for everything that decides about the result of the tests: the tests, their data, the runner and
 * the example pages.
 *
 * @param root the folder queryJS
 **************************************************************************************************************/
export function hashTests(root) {
	const files = ["test/java", "test/js", "test/support", "test/testdata"]
			.flatMap(folder => fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
					.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name)))
			.map(name => path.relative(root, name).replaceAll("\\", "/"));
	return hashFiles(root, [...files, "scripts/test.mjs", "scripts/test-events.mjs", "index.html", "index-noManual.html", "examples.js"]);
}
