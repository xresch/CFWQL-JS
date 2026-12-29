/**************************************************************************************************************
 * Runs the tests against dist/cfwquery.js.
 *
 *   npm test                                          all tests
 *   npm test -- test/java                             only the tests taken over from the Java project
 *   npm test -- test/js/direct.test.js --verbose      one file, with the name and duration of every test
 *   npm test -- test/js/editor.test.js --each         every test in its own process, to find a test that blocks
 *   npm test -- --name="Ctrl.Enter" --limit=30        tests by name (regular expression), limit in seconds
 *
 * Every file runs in its own process, multiple files at the same time. A process that does not finish within
 * the limit is ended and counted as failed. The option "timeout" of node:test can't be used for this: it does
 * not end a file if a test blocks the process, for example with an endless loop.
 *
 * @license MIT-License
 **************************************************************************************************************/
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { hashFile, hashTests } from "./hash.mjs";
import { MARKER } from "./test-events.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const getOption = name => args.find(arg => arg.startsWith("--"+name+"="))?.substring(name.length+3);
const isVerbose = args.includes("--verbose");
const isEach = args.includes("--each");
const namePattern = getOption("name");
const limitSeconds = Number(getOption("limit") ?? 120);
const targets = args.filter(arg => !arg.startsWith("--"));

if(!(limitSeconds > 0)) {
	console.error("--limit has to be a number of seconds.");
	process.exit(1);
}
for(const file of ["dist/cfwquery.js", "dist/cfwquery.css"]) {
	if(!fs.existsSync(path.join(root, file))) {
		console.error(file+" does not exist, execute 'npm run build' first.");
		process.exit(1);
	}
}

function findTests(target) {
	const full = path.resolve(root, target);
	if(fs.statSync(full).isFile()) { return [full]; }
	return fs.readdirSync(full, { recursive: true })
			.filter(name => /(^|[\\/])(Test[^\\/]*|[^\\/]*\.test)\.js$/.test(name))
			.map(name => path.join(full, name));
}

const relative = file => path.relative(root, file).replaceAll("\\", "/");

// Make sure that a report belongs to the current build and tests. Calculated before the first test starts, so that
// changes made in the meantime are noticed.
const bundleHash = hashFile(path.join(root, "dist/cfwquery.js"));
const stylesHash = hashFile(path.join(root, "dist/cfwquery.css"));
const testsHash = hashTests(root);

/**************************************************************************************************************
 * Executes one file in its own process.
 *
 * @param file absolute path
 * @param pattern regular expression for the names of the tests, or undefined for all
 * @returns {Promise<{events: object[], started: string[], isStopped: boolean, exitCode: number, output: string, millis: number}>}
 **************************************************************************************************************/
function execute(file, pattern) {
	const events = pathToFileURL(path.join(root, "scripts/test-events.mjs")).href;
	const parameters = ["--import", events, "--test-reporter="+events, "--test-reporter-destination=stdout"];
	if(pattern !== undefined) { parameters.push("--test-name-pattern="+pattern); }

	return new Promise(resolve => {
		const start = Date.now();
		const result = { events: [], started: [], isStopped: false, output: "" };
		const child = spawn(process.execPath, [...parameters, file], { cwd: root, env: { ...process.env, CFWQUERY_TEST_CHILD: "true" }, stdio: ["ignore", "pipe", "pipe"] });

		const timer = setTimeout(() => { result.isStopped = true; child.kill("SIGKILL"); }, limitSeconds*1000);

		for(const stream of [child.stdout, child.stderr]) {
			let rest = "";
			const read = line => {
				if(!line.startsWith(MARKER)) { result.output += line+"\n"; return; }
				const event = JSON.parse(line.substring(MARKER.length));
				if(event.started !== undefined) { result.started.push(event.started); } else { result.events.push(event); }
			};
			stream.setEncoding("utf8");
			stream.on("data", chunk => {
				const lines = (rest+chunk).split("\n");
				rest = lines.pop();
				lines.forEach(read);
			});
			stream.on("end", () => { if(rest !== "") { read(rest); } });
		}
		child.on("error", error => { result.output += error.message; });
		child.on("close", exitCode => {
			clearTimeout(timer);
			resolve({ ...result, exitCode, millis: Date.now()-start });
		});
	});
}

/**************************************************************************************************************
 * Results
 **************************************************************************************************************/
const files = (targets.length > 0 ? targets : ["test/java", "test/js"]).flatMap(findTests);
const counts = { passed: 0, failed: 0, skipped: 0 };
const perFile = new Map();

function count(type, file, name, millis, error) {
	counts[type]++;
	const entry = perFile.get(file) ?? { passed: 0, failed: 0, skipped: 0 };
	entry[type]++;
	// check-gates.mjs needs to know which tests of the Java project passed
	if(file.startsWith("test/java/")) { entry.names = { ...entry.names, [name]: (entry.names?.[name] ?? "passed") === "passed" ? type : entry.names[name] }; }
	perFile.set(file, entry);
	if(isVerbose || isEach) { console.log(type.padEnd(8)+String(Math.round(millis ?? 0)).padStart(7)+" ms  "+file+" > "+name); }
	if(type === "failed") {
		console.log("\nFAILED  "+file+" > "+name+"\n    "+String(error?.message ?? "").split("\n").slice(0, 12).join("\n    ")
			+"\n    "+(error?.stack ?? "").split("\n").filter(line => /test[\\/]/.test(line)).slice(0, 2).join("\n    ").trim());
	}
}

function evaluate(file, result) {
	const name = relative(file);

	for(const event of result.events) {
		// Suites are only counted if they fail by themselves: a problem in a method that runs before or
		// after the tests would not be noticed otherwise.
		if(event.isSuite && (event.type === "passed" || event.failureType === "subtestsFailed")) { continue; }
		count(event.isSkipped ? "skipped" : event.type, name, event.name, event.millis, event);
	}

	if(result.isStopped) {
		count("failed", name, result.started.at(-1) ?? "(before the first test)", result.millis
			, { message: "Stopped, not finished after "+limitSeconds+" seconds. This is the last test that was started." });
	} else if(result.exitCode !== 0 && !result.events.some(event => event.type === "failed")) {
		// for example a syntax error, an error while loading the file, or no memory left
		count("failed", name, "the process ended with code "+result.exitCode+", last test: "+(result.started.at(-1) ?? "none"), result.millis
			, { message: result.output.trim().split("\n").slice(-15).join("\n") });
	} else if(result.events.length === 0 && namePattern === undefined) {
		count("failed", name, "the file did not execute any test", result.millis);
	}
}

/**************************************************************************************************************
 * Execution
 **************************************************************************************************************/
let jobs = files.map(file => ({ file, pattern: namePattern }));
if(isEach) {
	const escape = text => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
	jobs = files.flatMap(file => [...fs.readFileSync(file, "utf8").matchAll(/^\s*it\("((?:[^"\\]|\\.)*)"/gm)]
			.map(match => ({ file, pattern: "(^| )"+escape(JSON.parse('"'+match[1]+'"'))+"$" })));
}
// big files first, so that the last process does not run alone at the end
jobs.sort((a, b) => fs.statSync(b.file).size - fs.statSync(a.file).size);

const queue = [...jobs];
await Promise.all(Array.from({ length: Math.max(2, Math.min(6, os.availableParallelism() - 1)) }, async () => {
	while(queue.length > 0) {
		const { file, pattern } = queue.shift();
		evaluate(file, await execute(file, pattern));
	}
}));

console.log("");
for(const [file, entry] of [...perFile].sort()) {
	console.log((entry.failed > 0 ? "FAILED " : "ok     ")+file+": "+entry.passed+" passed, "+entry.failed+" failed, "+entry.skipped+" skipped");
}
console.log("\nTotal: "+counts.passed+" passed, "+counts.failed+" failed, "+counts.skipped+" skipped");
process.exitCode = (counts.failed > 0 || counts.skipped > 0 || counts.passed === 0) ? 1 : 0;

// read by check-gates.mjs
if(targets.length === 0 && namePattern === undefined && !isEach) {
	const report = { date: new Date().toISOString(), bundle: bundleHash, styles: stylesHash, tests: testsHash, counts, files: Object.fromEntries([...perFile].sort()) };
	fs.writeFileSync(path.join(root, "test/report.json"), JSON.stringify(report, null, "\t")+"\n");
}
