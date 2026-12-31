/**************************************************************************************************************
 * Checks if everything of the Java project is available and tested in JavaScript, and shows the evidence:
 *
 *   Gate A  Code:       all sources, commands and functions, and the source direct
 *   Gate B  Structure:  comments, every component in its own file, current build
 *   Gate C  Tests:      all Java tests with unchanged queries and assertions, except for the changes listed in
 *                       CHANGED_QUERIES (porting/notes.mjs)
 *   Gate D  Results:    every test passes with the current build
 *
 *   npm run check:gates
 *
 * The expected state is read from the Java files. If they are not available, docs/porting.json is used. Needs the
 * report of a full test run (npm test).
 *
 * @license MIT-License
 **************************************************************************************************************/
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { BUILD_FILES, hashBuild, hashTests } from "./hash.mjs";
import { createInventory, describeTests, hash, hasJavaProject, REQUESTED_SOURCES } from "./porting/inventory.mjs";
import { CHANGED_QUERIES, REMOVED_METHODS } from "./porting/notes.mjs";
import { readJava, readJavaScript, readMethods } from "./porting/tokens.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = path.resolve(root, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n");
const exists = file => fs.existsSync(path.join(root, file));
const listFiles = (folder, extension) => fs.readdirSync(path.join(root, folder), { recursive: true })
		.map(name => folder+"/"+name.replaceAll("\\", "/")).filter(name => name.endsWith(extension)).sort();

//#############################################################################################################
// Results
//#############################################################################################################
const gates = new Map();
let currentGate = null;

function startGate(name) { currentGate = []; gates.set(name, currentGate); }

/**************************************************************************************************************
 * @param description what has been checked, with the numbers
 * @param problems list of texts, empty if everything is fine
 **************************************************************************************************************/
function check(description, problems) { currentGate.push({ description, problems }); }

const compareLists = (expectedList, actualList, what) => [
	  ...expectedList.filter(entry => !actualList.includes(entry)).map(entry => "missing "+what+": "+entry)
	, ...actualList.filter(entry => !expectedList.includes(entry)).map(entry => "unexpected "+what+": "+entry)
];

//#############################################################################################################
// Data
//#############################################################################################################
const saved = exists("docs/porting.json") ? JSON.parse(read("docs/porting.json")) : null;
const hasJava = hasJavaProject(project);
const expected = hasJava ? createInventory(project) : saved;
if(expected === null || !BUILD_FILES.every(exists)) {
	console.error("docs/porting.json or a file in the folder dist is missing, execute 'npm run porting' and 'npm run build' first.");
	process.exit(1);
}

// the build is loaded like in a browser, the registry says what is really available
for(const file of ["dist/cfwquery-core.js", "dist/cfwquery-manual.js"]) { vm.runInThisContext(read(file), { filename: file }); }
const { CFWQueryCommand, CFWQueryFunction, CFWQueryRegistry, CFWQuerySource } = globalThis.CFWQuery.internals;
const toObject = map => Object.fromEntries([...map.entrySet()].map(entry => [entry.getKey(), entry.getValue()]));

const DIRECT = { name: "direct", aliases: [], className: "CFWQuerySourceDirect", methods: [] };
const KINDS = [
	  { title: "source", folder: "sources", components: [...expected.sources, DIRECT], registry: toObject(CFWQueryRegistry.getSourceList()), base: CFWQuerySource }
	, { title: "command", folder: "commands", components: expected.commands, registry: toObject(CFWQueryRegistry.getCommandList()), base: CFWQueryCommand }
	, { title: "function", folder: "functions", components: expected.functions, registry: toObject(CFWQueryRegistry.getFunctionList()), base: CFWQueryFunction }
];
const allComponents = KINDS.flatMap(({ folder, components }) => components.map(component => ({ ...component, file: "src/"+folder+"/"+component.className+".js" })));
const existingComponents = allComponents.filter(({ file }) => exists(file));

//#############################################################################################################
// Gate A
//#############################################################################################################
startGate("Gate A - Code");

check(hasJava ? "docs/porting.json contains the same as the Java files" : "The Java project is not available, docs/porting.json is used"
	, (JSON.stringify(saved) === JSON.stringify(expected)) ? [] : ["docs/porting.json is not up to date, execute 'npm run porting'"]);

check("Exactly the requested sources: "+[...REQUESTED_SOURCES, DIRECT.name].join(", ")
	, compareLists([...REQUESTED_SOURCES, DIRECT.name], Object.keys(KINDS[0].registry), "source"));

for(const { title, components, registry, base } of KINDS) {
	const names = components.flatMap(({ name, aliases }) => [name, ...aliases]).map(name => name.toLowerCase());
	const problems = compareLists(names, Object.keys(registry), title);
	for(const { name, aliases, className } of components) {
		for(const key of [name, ...aliases].map(text => text.toLowerCase())) {
			const registered = registry[key];
			if(registered === undefined) { continue; }
			if(registered.name !== className) { problems.push(key+" is registered with "+registered.name+" instead of "+className); }
			if(!(registered.prototype instanceof base)) { problems.push(className+" does not extend "+base.name); }
		}
	}
	check(components.length+" "+title+"s are registered in the build"+(names.length > components.length ? ", with "+(names.length - components.length)+" aliases" : ""), problems);
}

//--------------------------------------------------
// Methods
{
	const problems = [];
	let count = 0;
	for(const { className, methods, java, file } of existingComponents) {
		const ported = new Map(readMethods(readJavaScript(read(file))).map(method => [method.name, method]));
		const original = (hasJava && java !== undefined) ? readMethods(readJava(fs.readFileSync(path.join(project, java), "utf8"))) : [];
		for(const method of methods) {
			count++;
			const isRemoved = REMOVED_METHODS[className]?.[method] !== undefined;
			if(ported.has(method) === isRemoved) { problems.push(className+"."+method+"() "+(isRemoved ? "exists, but is documented as removed" : "does not exist")); }
			// a method that has only been created, but not ported
			const hasCode = original.some(({ name, tokens }) => name === method && tokens.length > 0);
			if(hasCode && ported.get(method)?.tokens.length === 0) { problems.push(className+"."+method+"() is empty"); }
		}
	}
	const countRemoved = Object.values(REMOVED_METHODS).reduce((total, methods) => total + Object.keys(methods).length, 0);
	check((count - countRemoved)+" of "+count+" methods of the Java components exist, "+countRemoved+" are documented as not needed. None is empty that is not empty in Java", problems);
}

//--------------------------------------------------
// Manual
{
	const problems = [];
	for(const { title, components } of KINDS) {
		for(const { name } of components) {
			const text = (globalThis.CFWQuery.CFWQueryManual.getPageHTML(title, name) ?? "").split("<h2>Usage</h2>")[1] ?? "";
			if(text.replace(/<[^>]*>/g, "").trim().length < 20) { problems.push("no description: "+title+" "+name); }
		}
	}
	check("The manual describes all "+allComponents.length+" components", problems);
}

//#############################################################################################################
// Gate B
//#############################################################################################################
startGate("Gate B - Structure");

//--------------------------------------------------
// Files of the Components
{
	const problems = [];
	const classNames = allComponents.map(({ className }) => className);
	for(const { file, className } of allComponents) {
		if(!exists(file)) { problems.push("missing file: "+file); continue; }
		const inFile = [...read(file).matchAll(/^\s*(?:export )?(?:default )?class (\w+)/gm)].map(match => match[1]).filter(name => classNames.includes(name));
		if(inFile.join() !== className) { problems.push(file+" contains the components: "+(inFile.join(", ") || "none")); }
	}
	check(allComponents.length+" components, each one in its own file", problems);
}

//--------------------------------------------------
// Comments
{
	const problems = [];
	let countJava = 0;
	let countPorted = 0;
	const countBlocks = code => (code.match(/\/\*\*/g) ?? []).length;

	for(const { file, java } of existingComponents) {
		const code = read(file);
		if(!/\/\*\*(?:(?!\*\/)[^])*@license MIT-License(?:(?!\*\/)[^])*\*\/(?:\s|\/\/.*)*export class/.test(code)) { problems.push(file+": no comment with the license in front of the class"); }

		const lines = code.split("\n");
		lines.forEach((line, index) => {
			const name = line.match(/^\t(?:static )?(\w+)\(.*\{/)?.[1];
			if(name === undefined || name === "constructor") { return; }
			let previous = index - 1;
			while(previous > 0 && lines[previous].trim() === "") { previous--; }
			if(!/\*\/\s*$/.test(lines[previous]) && !/^\s*\/\//.test(lines[previous])) { problems.push(file+":"+(index+1)+" "+name+"() has no comment"); }
		});

		if(hasJava && java !== undefined) {
			countPorted += countBlocks(code);
			countJava += countBlocks(fs.readFileSync(path.join(project, java), "utf8"));
		}
	}
	check("Every component and every method in it has a comment block"+(hasJava ? " ("+countPorted+" blocks, "+countJava+" in Java)" : ""), problems);

	const files = listFiles("src", ".js");
	check(files.length+" files in src have a header with the license, except XRRandomRPGClass.js which has none in Java too"
		, files.filter(file => !read(file).includes("@license") && !file.endsWith("/XRRandomRPGClass.js")).map(file => "no license: "+file));
}

//--------------------------------------------------
// Build
{
	const result = spawnSync(process.execPath, [path.join(root, "scripts/build.mjs"), "--check"], { cwd: root, encoding: "utf8" });
	check(BUILD_FILES.join(", ")+" were created from the current code, manual and styles", (result.status === 0) ? [] : [(result.stdout+result.stderr).trim()]);
}

//--------------------------------------------------
// Libraries
{
	const problems = [];
	const versions = JSON.parse(read("package.json")).devDependencies;
	const html = read("index.html");
	const libraries = [...html.matchAll(/(?:src|href)="https:\/\/cdn\.jsdelivr\.net\/npm\/([\w.-]+)@([\w.-]+)\//g)];
	for(const [, name, version] of libraries) {
		if(versions[name] !== version) { problems.push("index.html uses "+name+" "+version+", tested is "+versions[name]); }
	}
	for(const name of ["jquery", "moment", "chart.js", "codemirror"]) {
		if(!libraries.some(library => library[1] === name)) { problems.push("index.html does not load "+name); }
	}
	if(!html.includes("<script src=\"dist/cfwquery-core.js\">")) { problems.push("index.html does not load dist/cfwquery-core.js"); }

	// the entry of dist/cfwquery-bundle.js is the only file that imports libraries
	for(const file of listFiles("src", ".js").filter(name => name !== "src/bundle.js")) {
		for(const [, target] of read(file).matchAll(/^(?:import\b[^;"']*|export\s*(?:\{[^}]*\}|\*)\s*from\s*)["']([^"']+)["'];/gm)) {
			if(!target.startsWith(".") && target !== "virtual:manual-pages") { problems.push(file+" imports the library "+target); }
		}
	}
	check(libraries.length+" library files are loaded from a CDN in index.html, with the tested versions. Only the bundle contains libraries", problems);
}

//--------------------------------------------------
// Text as Code
{
	const problems = listFiles("src", ".js").filter(file => {
		const tokens = readJavaScript(read(file));
		return tokens.some(({ type, value }, index) => type === "name" && tokens[index+1]?.value === "("
					&& ((value === "eval" && tokens[index-1]?.value !== ".") || (value === "Function" && tokens[index-1]?.value !== ".")));
	});
	check("Text is never executed as code (eval, new Function)", problems);
}

{
	const files = ["index.html", "examples.js", "README.md", "LICENSE", "docs/PORTING.md", ...BUILD_FILES];
	check("Files exist: "+files.join(", "), files.filter(file => !exists(file)).map(file => "missing: "+file));
}

//#############################################################################################################
// Gate C
//#############################################################################################################
startGate("Gate C - Tests");

/** Returns the strings with the texts of the Java test, for the changes that are listed in CHANGED_QUERIES. */
function undoChanges(name, strings, problems) {
	return (CHANGED_QUERIES[name] ?? []).reduce((result, [java, javaScript]) => {
		const count = result.join("\n").split(javaScript).length - 1;
		if(count !== 1) { problems.push(name+": found "+count+" times instead of once: "+javaScript); }
		return result.map(string => string.replace(javaScript, () => java));
	}, strings);
}

const sum = getNumber => expected.tests.reduce((total, { methods }) => total + methods.reduce((count, method) => count + getNumber(method), 0), 0);

{
	const missing = [];
	const strings = [];
	const assertions = [];
	const skipped = [];
	for(const { className, methods } of expected.tests) {
		const file = "test/java/"+className+".js";
		if(!exists(file)) { missing.push("missing file: "+file); continue; }
		const tokens = readJavaScript(read(file));
		const ported = new Map(describeTests(tokens, () => true).map(method => [method.name, method]));

		for(const { type, value } of tokens) {
			if(type === "name" && ["skip", "todo", "only"].includes(value)) { skipped.push(file+" contains '"+value+"'"); }
		}

		for(const method of methods) {
			const actual = ported.get(method.name);
			const name = className+"."+method.name;
			if(actual === undefined) { missing.push("missing method: "+name); continue; }
			if(undoChanges(name, actual.strings, strings).map(hash).join() !== method.stringHashes.join()) { strings.push(name+": the strings are different"); }
			if(actual.assertions.length !== method.assertions) { assertions.push(name+": "+actual.assertions.length+" instead of "+method.assertions+" assertions"); }
			else if(actual.assertions.map(assertion => hash(JSON.stringify(assertion))).join() !== method.assertionHashes.join()) { assertions.push(name+": the assertions are different"); }
		}
	}
	check(sum(() => 1)+" test methods of "+expected.tests.length+" classes exist", missing);
	check(sum(method => method.stringHashes.length)+" strings in the tests are the same, in the same order. "+sum(method => method.queries)+" of them are queries. "+Object.keys(CHANGED_QUERIES).length+" tests have documented changes", strings);
	check(sum(method => method.assertions)+" assertions are the same: name, texts, numbers and order", assertions);
	check("No test is marked to be skipped", skipped);
}

{
	const problems = expected.testdata.filter(({ name, hash: expectedHash }) => {
		const file = "test/testdata/"+name;
		return !exists(file) || hash(read(file)) !== expectedHash;
	}).map(({ name }) => name+" is missing or different");
	check(expected.testdata.length+" files with test data are the same", problems);
}

{
	const files = listFiles("test/js", ".test.js");
	const TOPICS = { "source direct": "source direct", "source web": "source web", "public API": "execute" };
	const text = files.map(read).join("\n");
	const problems = Object.entries(TOPICS).filter(([, name]) => !text.includes("describe(\""+name+"\"")).map(([topic]) => "no tests for: "+topic);
	if(!files.includes("test/js/rendering.test.js")) { problems.push("no tests for: rendering"); }
	check("Separate tests for "+Object.keys(TOPICS).join(", ")+", rendering ("+files.length+" files)", problems);
}

//#############################################################################################################
// Gate D
//#############################################################################################################
startGate("Gate D - Results");

if(!exists("test/report.json")) {
	check("Report of a full test run", ["test/report.json is missing, execute 'npm test'"]);
}else {
	const report = JSON.parse(read("test/report.json"));
	const { passed, failed, skipped } = report.counts;

	check("The report of "+report.date+" belongs to the current build and to the current tests", [
		  ...(report.build === hashBuild(root) ? [] : ["the build has changed since then, execute 'npm test'"])
		, ...(report.tests === hashTests(root) ? [] : ["the tests have changed since then, execute 'npm test'"])
	]);
	check("All tests: "+passed+" passed, "+failed+" failed, "+skipped+" skipped"
		, (failed === 0 && skipped === 0 && passed > 0) ? [] : ["not all tests passed"]);

	const files = [...listFiles("test/java", ".js"), ...listFiles("test/js", ".test.js")];
	check(files.length+" files with tests have been executed", files.filter(file => !(report.files[file]?.passed > 0)).map(file => "not executed: "+file));

	const tests = expected.tests.flatMap(({ className, methods }) => methods.map(({ name }) => ({ file: "test/java/"+className+".js", name: className+"."+name })));
	const notPassed = tests.filter(({ file, name }) => report.files[file]?.names?.[name] !== "passed");
	check((tests.length - notPassed.length)+" of "+tests.length+" Java test methods passed", notPassed.map(({ name }) => "not passed: "+name));
}

//#############################################################################################################
// Output
//#############################################################################################################
let isFailed = false;
for(const [name, checks] of gates) {
	const isMet = checks.every(({ problems }) => problems.length === 0);
	if(!isMet) { isFailed = true; }
	console.log("\n"+name+": "+(isMet ? "MET" : "NOT MET"));
	for(const { description, problems } of checks) {
		console.log("  "+(problems.length === 0 ? "ok     " : "FAILED ")+description);
		problems.slice(0, 20).forEach(problem => console.log("           "+problem));
		if(problems.length > 20) { console.log("           ... and "+(problems.length - 20)+" more"); }
	}
}
console.log("\n"+(isFailed ? "Not all gates are met." : "All gates are met."));
process.exitCode = isFailed ? 1 : 0;
