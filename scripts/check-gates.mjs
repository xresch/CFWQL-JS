/**************************************************************************************************************
 * Checks if everything of the Java project is available and tested in JavaScript, and shows the evidence:
 *
 *   Gate A  Code:       all sources, commands and functions, and the source direct
 *   Gate B  Structure:  comments, every component in its own file, current build
 *   Gate C  Tests:      all Java tests with unchanged queries and assertions, except for the changes listed in
 *                       CHANGED_QUERIES and CHANGED_VALUES (porting/notes.mjs)
 *   Gate D  Results:    every test passes with the current build
 *
 *   npm run check:gates
 *
 * The expected state is read from the Java files. If they are not available, docs/porting.json is used. Needs the
 * report of a full test run (npm test).
 *
 * Every check has its own function. The list at the end of this file defines which gate it belongs to.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { BUILD_FILES, EXAMPLE_PAGES, hashBuild, hashTests } from "./hash.mjs";
import { createInventory, describeTests, hash, hasJavaProject, REQUESTED_SOURCES } from "./porting/inventory.mjs";
import { CHANGED_QUERIES, CHANGED_VALUES, REMOVED_METHODS, RENAMED } from "./porting/notes.mjs";
import { readJava, readJavaScript, readMethods } from "./porting/tokens.mjs";
import { addVersion } from "./version.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = path.resolve(root, "..");

//#############################################################################################################
// Files
//#############################################################################################################

const exists = file => fs.existsSync(path.join(root, file));
const read = file => fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n");
const readJavaFile = file => fs.readFileSync(path.join(project, file), "utf8");

/** Returns the paths of all files in a folder and its subfolders. */
function listFiles(folder, extension) {
	return fs.readdirSync(path.join(root, folder), { recursive: true })
			.map(name => folder+"/"+name.replaceAll("\\", "/"))
			.filter(name => name.endsWith(extension))
			.sort();
}

//#############################################################################################################
// Results
//#############################################################################################################

/** The results of the current gate. */
let results = [];

/*****************************************************************************************************
 * Adds the result of a check to the current gate.
 *
 * @param description what has been checked, with the numbers
 * @param problems list of texts, empty if everything is fine
 *****************************************************************************************************/
function check(description, problems) {
	results.push({ description, problems });
}

/** Returns a problem for every entry that is only in one of the lists. */
function compareLists(expectedList, actualList, what) {
	const missing = expectedList.filter(entry => !actualList.includes(entry));
	const unexpected = actualList.filter(entry => !expectedList.includes(entry));
	return [
		  ...missing.map(entry => "missing "+what+": "+entry)
		, ...unexpected.map(entry => "unexpected "+what+": "+entry)
	];
}

//#############################################################################################################
// Data
//#############################################################################################################

//================================================================
// The expected state
//================================================================
const hasJava = hasJavaProject(project);
const saved = exists("docs/porting.json") ? JSON.parse(read("docs/porting.json")) : null;
const expected = hasJava ? createInventory(project) : saved;

if(expected === null || !BUILD_FILES.every(exists)) {
	console.error("docs/porting.json or a file in the folder dist is missing, execute 'npm run porting' and 'npm run build' first.");
	process.exit(1);
}

//================================================================
// The build is loaded like in a browser. The registry says what
// is really available.
//================================================================
for(const file of ["dist/cfwquery-core.js", "dist/cfwquery-manual.js"].map(addVersion)) {
	vm.runInThisContext(read(file), { filename: file });
}
const { CFWQueryManual, internals } = globalThis.CFWQuery;
const { CFWQueryCommand, CFWQueryFunction, CFWQueryRegistry, CFWQuerySource } = internals;

/** Converts a map of the build to an object. */
function toObject(map) {
	return Object.fromEntries([...map.entrySet()].map(entry => [entry.getKey(), entry.getValue()]));
}

//================================================================
// All components: sources, commands and functions
//================================================================

/** The only component that does not exist in Java. */
const DIRECT = { name: "direct", aliases: [], className: "CFWQuerySourceDirect", methods: [] };

const KINDS = [
	{
		  title: "source"
		, folder: "sources"
		, components: [...expected.sources, DIRECT]
		, registry: toObject(CFWQueryRegistry.getSourceList())
		, base: CFWQuerySource
	}
	, {
		  title: "command"
		, folder: "commands"
		, components: expected.commands
		, registry: toObject(CFWQueryRegistry.getCommandList())
		, base: CFWQueryCommand
	}
	, {
		  title: "function"
		, folder: "functions"
		, components: expected.functions
		, registry: toObject(CFWQueryRegistry.getFunctionList())
		, base: CFWQueryFunction
	}
];

const allComponents = KINDS.flatMap(({ folder, components }) => components.map(component => ({
	  ...component
	, file: "src/"+folder+"/"+component.className+".js"
})));
const existingComponents = allComponents.filter(({ file }) => exists(file));

/** Is false for components that do not exist in Java, and if the Java project is not available. */
const hasJavaFile = component => hasJava && component.java !== undefined;

//#############################################################################################################
// Gate A - Code
//#############################################################################################################

/*****************************************************************************************************
 * The saved list is used if the Java project is not available, therefore it has to be up to date.
 *****************************************************************************************************/
function checkSavedInventory() {
	const description = hasJava
			? "docs/porting.json contains the same as the Java files"
			: "The Java project is not available, docs/porting.json is used";
	const isSame = (JSON.stringify(saved) === JSON.stringify(expected));

	check(description, isSame ? [] : ["docs/porting.json is not up to date, execute 'npm run porting'"]);
}

/*****************************************************************************************************
 * The build contains the sources that were requested, and no others.
 *****************************************************************************************************/
function checkSources() {
	const names = [...REQUESTED_SOURCES, DIRECT.name];
	const { registry } = KINDS.find(({ title }) => title === "source");

	check("Exactly the requested sources: "+names.join(", "), compareLists(names, Object.keys(registry), "source"));
}

/*****************************************************************************************************
 * Every name and every alias is registered with the right class.
 *****************************************************************************************************/
function checkRegistry({ title, components, registry, base }) {
	//-------------------------------------------
	// Compare the names
	const names = components
			.flatMap(({ name, aliases }) => [name, ...aliases])
			.map(name => name.toLowerCase());
	const problems = compareLists(names, Object.keys(registry), title);

	//-------------------------------------------
	// Check the classes
	for(const { name, aliases, className } of components) {
		for(const key of [name, ...aliases].map(text => text.toLowerCase())) {
			const registered = registry[key];
			if(registered === undefined) { continue; }

			if(registered.name !== className) {
				problems.push(key+" is registered with "+registered.name+" instead of "+className);
			}
			if(!(registered.prototype instanceof base)) {
				problems.push(className+" does not extend "+base.name);
			}
		}
	}

	//-------------------------------------------
	// Add the result
	const countAliases = names.length - components.length;
	const aliasText = (countAliases > 0) ? ", with "+countAliases+" aliases" : "";
	check(components.length+" "+title+"s are registered in the build"+aliasText, problems);
}

/** Returns the methods in the base class of a component that are implemented, as Map(name >> method). */
function readInheritedMethods(file) {
	const baseClass = file.startsWith("src/commands/") ? "src/core/CFWQueryCommand.js"
					: file.startsWith("src/functions/") ? "src/core/CFWQueryFunction.js"
					: "src/core/CFWQuerySource.js";

	return new Map(readMethods(readJavaScript(read(baseClass)))
			.filter(({ tokens }) => tokens[0]?.value !== "throw") // has to be implemented by the component
			.map(method => [method.name, method]));
}

/*****************************************************************************************************
 * Every method of a Java component exists in JavaScript with the same name, except for the ones that
 * are documented as removed or renamed. Methods that are the same for most components are in the base class.
 * A method that has only been created, but not ported, is a problem.
 *****************************************************************************************************/
function checkMethods() {
	// use the constants of the component, the results are compared with Java by other checks
	const USES_CONSTANTS = ["uniqueName", "uniqueNameAndAliases", "getTags", "summary", "syntax", "syntaxDetails", "descriptionHTML"];
	const getCode = ({ tokens }) => tokens.map(({ value }) => value).join(" ");

	const problems = [];
	let count = 0;
	let countInherited = 0;

	for(const component of existingComponents) {
		//-------------------------------------------
		// Read the methods of both versions
		const { className, methods, java, file } = component;
		const ported = new Map(readMethods(readJavaScript(read(file))).map(method => [method.name, method]));
		const inherited = readInheritedMethods(file);
		const original = hasJavaFile(component) ? readMethods(readJava(readJavaFile(java))) : [];

		for(const javaName of methods) {
			count++;
			const method = RENAMED[javaName] ?? javaName;
			const title = className+"."+method+"()";

			//-------------------------------------------
			// Check if it exists
			const isRemoved = REMOVED_METHODS[className]?.[javaName] !== undefined;
			const isInherited = !isRemoved && !ported.has(method) && inherited.has(method);
			if(isRemoved && ported.has(method)) { problems.push(title+" exists, but is documented as removed"); }
			if(!isRemoved && !isInherited && !ported.has(method)) { problems.push(title+" does not exist"); }

			//-------------------------------------------
			// Check if Java does the same as the base class
			if(isInherited) {
				countInherited++;
				const isSame = original.every(other => other.name !== javaName || getCode(other) === getCode(inherited.get(method)));
				if(!USES_CONSTANTS.includes(method) && !isSame) { problems.push(title+" only exists in the base class, but is different in Java"); }
			}

			//-------------------------------------------
			// Check if it is empty
			const hasCode = original.some(({ name, tokens }) => name === javaName && tokens.length > 0);
			const isEmpty = (ported.get(method)?.tokens.length === 0);
			if(hasCode && isEmpty) { problems.push(title+" is empty"); }
		}
	}

	//-------------------------------------------
	// Add the result
	const countRemoved = Object.values(REMOVED_METHODS)
			.reduce((total, methods) => total + Object.keys(methods).length, 0);
	check((count - countRemoved)+" of "+count+" methods of the Java components exist, "
			+countInherited+" of them in the base class. "+countRemoved+" are documented as not needed. None is empty that is not empty in Java", problems);
}

/*****************************************************************************************************
 * The descriptions are constants like SUMMARY. A missing one would be shown as "undefined".
 *****************************************************************************************************/
function checkDescriptions() {
	const problems = [];
	for(const { title, registry } of KINDS) {
		const methods = (title === "source") ? ["summary"] : ["summary", "syntax", "syntaxDetails"];
		for(const [name, componentClass] of Object.entries(registry)) {
			const component = new componentClass(null);
			for(const method of methods) {
				if(typeof component[method]() !== "string") { problems.push(title+" "+name+" has no "+method); }
			}
		}
	}
	check("All components have a summary, all commands and functions have a description of their syntax", problems);
}

/*****************************************************************************************************
 * The manual has a page with a description for every component.
 *****************************************************************************************************/
function checkManual() {
	const MIN_LENGTH = 20;
	const problems = [];

	for(const { title, components } of KINDS) {
		for(const { name } of components) {
			const html = CFWQueryManual.getPageHTML(title, name) ?? "";
			const description = html.split("<h2>Usage</h2>")[1] ?? "";
			const text = description.replace(/<[^>]*>/g, "").trim();
			if(text.length < MIN_LENGTH) { problems.push("no description: "+title+" "+name); }
		}
	}
	check("The manual describes all "+allComponents.length+" components", problems);
}

//#############################################################################################################
// Gate B - Structure
//#############################################################################################################

/*****************************************************************************************************
 * The file of a component contains this component, and no other one.
 *****************************************************************************************************/
function checkComponentFiles() {
	const problems = [];
	const classNames = allComponents.map(({ className }) => className);

	for(const { file, className } of allComponents) {
		if(!exists(file)) {
			problems.push("missing file: "+file);
			continue;
		}
		const inFile = [...read(file).matchAll(/^\s*(?:export )?(?:default )?class (\w+)/gm)]
				.map(match => match[1])
				.filter(name => classNames.includes(name));
		if(inFile.join() !== className) {
			problems.push(file+" contains the components: "+(inFile.join(", ") || "none"));
		}
	}
	check(allComponents.length+" components, each one in its own file", problems);
}

/** Returns the methods of a class that have no comment above them, as [{ line, name }]. */
function findMethodsWithoutComment(code) {
	const lines = code.split("\n");
	const result = [];

	lines.forEach((line, index) => {
		const name = line.match(/^\t(?:static )?(\w+)\(.*\{/)?.[1];
		if(name === undefined || name === "constructor") { return; }

		// empty lines between the comment and the method are allowed
		let previous = index - 1;
		while(previous > 0 && lines[previous].trim() === "") { previous--; }

		const isEndOfBlock = /\*\/\s*$/.test(lines[previous]);
		const isLineComment = /^\s*\/\//.test(lines[previous]);
		if(!isEndOfBlock && !isLineComment) { result.push({ line: index+1, name }); }
	});
	return result;
}

/*****************************************************************************************************
 * Every component has a header with the license at the beginning of its file, and a comment for every
 * method. The number of blocks is compared by eye with the one in Java.
 *****************************************************************************************************/
function checkComments() {
	// the file starts with a comment block that contains the license
	const HEADER_WITH_LICENSE = /^\/\*\*(?:(?!\*\/)[^])*@license MIT-License(?:(?!\*\/)[^])*\*\//;
	const countBlocks = code => (code.match(/\/\*\*/g) ?? []).length;

	const problems = [];
	let countJava = 0;
	let countPorted = 0;

	for(const component of existingComponents) {
		//-------------------------------------------
		// Class and methods
		const { file, java } = component;
		const code = read(file);
		if(!HEADER_WITH_LICENSE.test(code)) {
			problems.push(file+": no header with the license at the beginning of the file");
		}
		for(const { line, name } of findMethodsWithoutComment(code)) {
			problems.push(file+":"+line+" "+name+"() has no comment");
		}

		//-------------------------------------------
		// Number of comments
		if(hasJavaFile(component)) {
			countPorted += countBlocks(code);
			countJava += countBlocks(readJavaFile(java));
		}
	}

	const numbers = hasJava ? " ("+countPorted+" blocks, "+countJava+" in Java)" : "";
	check("Every component and every method in it has a comment block"+numbers, problems);
}

/*****************************************************************************************************
 * Every file of the source code mentions its license.
 *****************************************************************************************************/
function checkLicenses() {
	const files = listFiles("src", ".js");
	const withoutLicense = files
			.filter(file => !read(file).includes("@license"));

	check(files.length+" files in src have a header with the license"
		, withoutLicense.map(file => "no license: "+file));
}

/*****************************************************************************************************
 * The files in the folder dist are the same as the ones that would be created now.
 *****************************************************************************************************/
function checkBuild() {
	const script = path.join(root, "scripts/build.mjs");
	const { status, stdout, stderr } = spawnSync(process.execPath, [script, "--check"], { cwd: root, encoding: "utf8" });

	check(BUILD_FILES.join(", ")+" were created from the current code, manual and styles"
		, (status === 0) ? [] : [(stdout+stderr).trim()]);
}

/*****************************************************************************************************
 * The example pages load the same versions of the libraries that are used by the tests. The source code
 * does not import any library, because they would become a part of the build.
 *****************************************************************************************************/
function checkLibraries() {
	//-------------------------------------------
	// Versions in the example pages
	const problems = [];
	const versions = JSON.parse(read("package.json")).devDependencies;
	const readLibraries = page => [...read(page).matchAll(/(?:src|href)="https:\/\/cdn\.jsdelivr\.net\/npm\/([\w.-]+)@([\w.-]+)\//g)]
			.map(([, name, version]) => ({ name, version }));

	for(const page of EXAMPLE_PAGES) {
		for(const { name, version } of readLibraries(page)) {
			if(versions[name] !== version) {
				problems.push(page+" uses "+name+" "+version+", tested is "+versions[name]);
			}
		}
	}

	//-------------------------------------------
	// Files that are needed by index.html
	const html = read("index.html");
	const libraries = readLibraries("index.html");
	for(const name of ["jquery", "moment", "chart.js", "codemirror"]) {
		if(!libraries.some(library => library.name === name)) { problems.push("index.html does not load "+name); }
	}
	const coreFile = addVersion("dist/cfwquery-core.min.js");
	if(!html.includes("<script src=\""+coreFile+"\">")) { problems.push("index.html does not load "+coreFile); }
	if(readLibraries("index-bundle.html").length > 0) {
		problems.push("index-bundle.html loads libraries, but the bundle already contains them");
	}

	//-------------------------------------------
	// Imports in the source code
	// only src/libraries.js imports libraries, for dist/cfwquery-bundle.js
	const IMPORTS = /^(?:import\b[^;"']*|export\s*(?:\{[^}]*\}|\*)\s*from\s*)["']([^"']+)["'];/gm;
	for(const file of listFiles("src", ".js").filter(name => name !== "src/libraries.js")) {
		for(const [, target] of read(file).matchAll(IMPORTS)) {
			const isOwnFile = target.startsWith(".") || target.startsWith("virtual:"); // created by build.mjs
			if(!isOwnFile) { problems.push(file+" imports the library "+target); }
		}
	}

	check(libraries.length+" library files are loaded from a CDN in index.html, with the tested versions. Only the bundle contains libraries", problems);
}

/*****************************************************************************************************
 * The text of a query must never be executed as code. Methods with the same name are allowed, like
 * expression.eval().
 *****************************************************************************************************/
function checkTextAsCode() {
	const files = listFiles("src", ".js").filter(file => {
		const tokens = readJavaScript(read(file));
		return tokens.some(({ type, value }, index) => {
			const isCall = (type === "name" && tokens[index+1]?.value === "(");
			const isMethod = (tokens[index-1]?.value === ".");
			return isCall && !isMethod && ["eval", "Function"].includes(value);
		});
	});
	check("Text is never executed as code (eval, new Function)", files);
}

/*****************************************************************************************************
 * The files that are needed by the users of the project.
 *****************************************************************************************************/
function checkRequiredFiles() {
	const files = [...EXAMPLE_PAGES, "examples.js", "README.md", "LICENSE", "docs/PORTING.md", ...BUILD_FILES];
	const missing = files.filter(file => !exists(file));

	check("Files exist: "+files.join(", "), missing.map(file => "missing: "+file));
}

//#############################################################################################################
// Gate C - Tests
//#############################################################################################################

/** Returns the sum of a number of all Java test methods. */
function sumOfTests(getNumber) {
	return expected.tests
			.flatMap(({ methods }) => methods)
			.reduce((total, method) => total + getNumber(method), 0);
}

/*****************************************************************************************************
 * Returns the strings with the texts of the Java test, for the changes that are listed in
 * CHANGED_QUERIES. Adds a problem if a listed change does not exist.
 *****************************************************************************************************/
function undoChanges(name, strings, problems) {
	let result = strings;
	for(const [java, javaScript] of CHANGED_QUERIES[name] ?? []) {
		const count = result.join("\n").split(javaScript).length - 1;
		if(count !== 1) { problems.push(name+": found "+count+" times instead of once: "+javaScript); }
		result = result.map(string => string.replace(javaScript, () => java));
	}
	return result;
}

/*****************************************************************************************************
 * Returns the assertions with the values of the Java test, for the changes that are listed in
 * CHANGED_VALUES. Adds a problem if a listed change does not exist.
 *****************************************************************************************************/
function undoValues(name, assertions, problems) {
	const result = assertions.map(assertion => ({ ...assertion, literals: [...assertion.literals] }));
	for(const [field, java, javaScript] of CHANGED_VALUES[name] ?? []) {
		const found = result.filter(({ literals }) => literals.join("\n") === javaScript+"\n"+field);
		if(found.length !== 1) { problems.push(name+": found "+found.length+" times instead of once: "+field+" is "+javaScript); }
		for(const { literals } of found) { literals[0] = java; }
	}
	return result;
}

/*****************************************************************************************************
 * Same as undoValues(), for the list of all strings of a test: the value is in front of the field.
 *****************************************************************************************************/
function undoValueStrings(name, strings) {
	const changes = CHANGED_VALUES[name] ?? [];
	return strings.map((string, index) =>
		changes.find(([field, , javaScript]) => string === javaScript && strings[index+1] === field)?.[1] ?? string);
}

/*****************************************************************************************************
 * Every Java test exists in JavaScript, with the same strings and assertions in the same order. No
 * test is skipped.
 *****************************************************************************************************/
function checkJavaTests() {
	const missing = [];
	const strings = [];
	const assertions = [];
	const skipped = [];

	for(const { className, methods } of expected.tests) {
		//-------------------------------------------
		// Read the file
		const file = "test/java/"+className+".js";
		if(!exists(file)) {
			missing.push("missing file: "+file);
			continue;
		}
		const tokens = readJavaScript(read(file));
		const ported = new Map(describeTests(tokens, () => true).map(method => [method.name, method]));

		//-------------------------------------------
		// Search for skipped tests
		for(const { type, value } of tokens) {
			if(type === "name" && ["skip", "todo", "only"].includes(value)) {
				skipped.push(file+" contains '"+value+"'");
			}
		}

		for(const method of methods) {
			//-------------------------------------------
			// Search the method
			const name = className+"."+method.name;
			const actual = ported.get(method.name);
			if(actual === undefined) {
				missing.push("missing method: "+name);
				continue;
			}

			//-------------------------------------------
			// Compare the strings
			const stringHashes = undoChanges(name, undoValueStrings(name, actual.strings), strings).map(hash);
			if(stringHashes.join() !== method.stringHashes.join()) {
				strings.push(name+": the strings are different");
			}

			//-------------------------------------------
			// Compare the assertions
			const assertionHashes = undoValues(name, actual.assertions, assertions).map(assertion => hash(JSON.stringify(assertion)));
			if(assertionHashes.length !== method.assertions) {
				assertions.push(name+": "+assertionHashes.length+" instead of "+method.assertions+" assertions");
			}else if(assertionHashes.join() !== method.assertionHashes.join()) {
				assertions.push(name+": the assertions are different");
			}
		}
	}

	//-------------------------------------------
	// Add the results
	const countTests = sumOfTests(() => 1);
	const countStrings = sumOfTests(method => method.stringHashes.length);
	const countQueries = sumOfTests(method => method.queries);
	const countAssertions = sumOfTests(method => method.assertions);
	const countChanged = Object.keys(CHANGED_QUERIES).length;
	const countValues = Object.values(CHANGED_VALUES).flat().length;

	check(countTests+" test methods of "+expected.tests.length+" classes exist", missing);
	check(countStrings+" strings in the tests are the same, in the same order. "
			+countQueries+" of them are queries. "+countChanged+" tests have documented changes", strings);
	check(countAssertions+" assertions are the same: name, texts, numbers and order. "+countValues+" values have documented changes", assertions);
	check("No test is marked to be skipped", skipped);
}

/*****************************************************************************************************
 * The files that are read by the Java tests have the same content.
 *****************************************************************************************************/
function checkTestdata() {
	const different = expected.testdata.filter(entry => {
		const file = "test/testdata/"+entry.name;
		return !exists(file) || hash(read(file)) !== entry.hash;
	});
	check(expected.testdata.length+" files with test data are the same"
		, different.map(({ name }) => name+" is missing or different"));
}

/*****************************************************************************************************
 * Everything that has no Java tests has its own tests.
 *****************************************************************************************************/
function checkSeparateTests() {
	/** What has to be tested, and the name of the describe() with these tests. */
	const TOPICS = {
		  "source direct": "source direct"
		, "source web": "source web"
		, "public API": "execute"
	};
	const files = listFiles("test/js", ".test.js");
	const text = files.map(read).join("\n");

	const problems = Object.entries(TOPICS)
			.filter(([, name]) => !text.includes("describe(\""+name+"\""))
			.map(([topic]) => "no tests for: "+topic);
	if(!files.includes("test/js/rendering.test.js")) { problems.push("no tests for: rendering"); }

	check("Separate tests for "+Object.keys(TOPICS).join(", ")+", rendering ("+files.length+" files)", problems);
}

//#############################################################################################################
// Gate D - Results
//#############################################################################################################

/*****************************************************************************************************
 * The report of the last test run belongs to the current files, and all tests have passed.
 *****************************************************************************************************/
function checkReport() {
	//-------------------------------------------
	// Read the report
	if(!exists("test/report.json")) {
		check("Report of a full test run", ["test/report.json is missing, execute 'npm test'"]);
		return;
	}
	const report = JSON.parse(read("test/report.json"));

	//-------------------------------------------
	// Current files
	const outdated = [];
	if(report.build !== hashBuild(root)) { outdated.push("the build has changed since then, execute 'npm test'"); }
	if(report.tests !== hashTests(root)) { outdated.push("the tests have changed since then, execute 'npm test'"); }
	check("The report of "+report.date+" belongs to the current build and to the current tests", outdated);

	//-------------------------------------------
	// All tests
	const { passed, failed, skipped } = report.counts;
	const isPassed = (failed === 0 && skipped === 0 && passed > 0);
	check("All tests: "+passed+" passed, "+failed+" failed, "+skipped+" skipped"
		, isPassed ? [] : ["not all tests passed"]);

	//-------------------------------------------
	// Every file with tests
	const files = [...listFiles("test/java", ".js"), ...listFiles("test/js", ".test.js")];
	const notExecuted = files.filter(file => !(report.files[file]?.passed > 0));
	check(files.length+" files with tests have been executed", notExecuted.map(file => "not executed: "+file));

	//-------------------------------------------
	// Every Java test
	const tests = expected.tests.flatMap(({ className, methods }) => methods.map(method => ({
		  file: "test/java/"+className+".js"
		, name: className+"."+method.name
	})));
	const notPassed = tests.filter(({ file, name }) => report.files[file]?.names?.[name] !== "passed");
	check((tests.length - notPassed.length)+" of "+tests.length+" Java test methods passed"
		, notPassed.map(({ name }) => "not passed: "+name));
}

//#############################################################################################################
// Execution
//#############################################################################################################

/** All gates with their checks, in the order of the output. */
const GATES = {
	"Gate A - Code": () => {
		checkSavedInventory();
		checkSources();
		KINDS.forEach(checkRegistry);
		checkMethods();
		checkDescriptions();
		checkManual();
	}
	, "Gate B - Structure": () => {
		checkComponentFiles();
		checkComments();
		checkLicenses();
		checkBuild();
		checkLibraries();
		checkTextAsCode();
		checkRequiredFiles();
	}
	, "Gate C - Tests": () => {
		checkJavaTests();
		checkTestdata();
		checkSeparateTests();
	}
	, "Gate D - Results": () => {
		checkReport();
	}
};

/*****************************************************************************************************
 * Writes the results of one gate to the console.
 *****************************************************************************************************/
function printGate(name, isMet) {
	const MAX_PROBLEMS = 20;

	console.log("\n"+name+": "+(isMet ? "MET" : "NOT MET"));
	for(const { description, problems } of results) {
		console.log("  "+(problems.length === 0 ? "ok     " : "FAILED ")+description);
		for(const problem of problems.slice(0, MAX_PROBLEMS)) { console.log("           "+problem); }
		if(problems.length > MAX_PROBLEMS) {
			console.log("           ... and "+(problems.length - MAX_PROBLEMS)+" more");
		}
	}
}

let isFailed = false;
for(const [name, checkGate] of Object.entries(GATES)) {
	results = [];
	checkGate();
	const isMet = results.every(({ problems }) => problems.length === 0);
	if(!isMet) { isFailed = true; }
	printGate(name, isMet);
}
console.log("\n"+(isFailed ? "Not all gates are met." : "All gates are met."));
process.exitCode = isFailed ? 1 : 0;
