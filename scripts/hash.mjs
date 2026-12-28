/**************************************************************************************************************
 * Hashes that prove that a test report belongs to the current build and to the current tests.
 *
 * @license MIT-License
 **************************************************************************************************************/
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function hashFile(file) { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"); }

/**************************************************************************************************************
 * One hash for everything that decides about the result of the tests: the tests, their data and the runner.
 *
 * @param root the folder queryJS
 **************************************************************************************************************/
export function hashTests(root) {
	const result = crypto.createHash("sha256");
	const files = ["test/java", "test/js", "test/support", "test/testdata"]
			.flatMap(folder => fs.readdirSync(path.join(root, folder), { recursive: true, withFileTypes: true })
					.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name)))
			.concat(["scripts/test.mjs", "scripts/test-events.mjs"].map(file => path.join(root, file)));

	for(const file of files.map(name => path.relative(root, name).replaceAll("\\", "/")).sort()) {
		result.update(file+"\n"+hashFile(path.join(root, file))+"\n");
	}
	return result.digest("hex");
}
