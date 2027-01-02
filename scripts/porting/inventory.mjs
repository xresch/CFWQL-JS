/**************************************************************************************************************
 * Finds everything in the Java project that has to be ported: every registered source, command and function with
 * it's aliases, and every test method with it's assertions and strings. Only reads files.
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
import { getAssertions, getStrings, readJava, readMethods } from "./tokens.mjs";

const JAVA = "src/main/java/com/xresch/cfw/";
const QUERY = JAVA+"features/query/";
const TESTS = "src/test/java/com/xresch/cfw/tests/features/query/";

// the features whose components are part of the port
const FEATURES = [QUERY+"FeatureQuery.java", JAVA+"extensions/web/FeatureWebExtensions.java"];

export const REQUESTED_SOURCES = ["csv", "empty", "json", "random", "text", "web"];

export const hash = content => crypto.createHash("sha256").update(content).digest("hex").substring(0, 16);

/** Is false if only the folder queryJS is available, for example after it has been copied somewhere else. */
export function hasJavaProject(root) { return fs.existsSync(path.join(root, FEATURES[0])); }

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function findJavaFiles(root, directory) {
	return fs.readdirSync(path.join(root, directory), { recursive: true })
			.filter(name => name.endsWith(".java")).map(name => directory+name.replaceAll("\\", "/")).sort();
}

/** Returns the names of the classes in calls like: registerCommand(new CFWQueryCommandTop(null)) */
function findRegistered(tokens, method) {
	const result = [];
	tokens.forEach((token, index) => {
		if(token.value === method && tokens[index+1]?.value === "(" && tokens[index+2]?.value === "new") { result.push(tokens[index+3].value); }
	});
	return result;
}

/** Returns the values in the return statement of a method, constants are replaced by their value. */
function readReturnedNames(tokens, methods, methodName, file) {
	const body = methods.find(method => method.name === methodName)?.tokens;
	if(body === undefined) { throw new Error(file+": the method "+methodName+"() was not found."); }

	return body.filter(({ type, value }) => type === "string" || (type === "name" && !["return", "new", "String"].includes(value)))
			.map(({ type, value }) => {
				if(type === "string") { return value; }
				const index = tokens.findIndex((token, i) => token.value === value && tokens[i+1]?.value === "=" && tokens[i+2]?.type === "string");
				if(index === -1) { throw new Error(file+": the constant "+value+" was not found."); }
				return tokens[index+2].value;
			});
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function readComponents(root) {

	const files = findJavaFiles(root, JAVA);
	const findFile = className => {
		const file = files.find(name => name.endsWith("/"+className+".java"));
		if(file === undefined) { throw new Error("The Java class "+className+" was not found."); }
		return file;
	};
	const read = file => readJava(fs.readFileSync(path.join(root, file), "utf8"));

	const readAll = (method, nameMethod) => FEATURES.flatMap(feature => findRegistered(read(feature), method)).map(className => {
		const file = findFile(className);
		const tokens = read(file);
		const methods = readMethods(tokens);
		const [name, ...aliases] = readReturnedNames(tokens, methods, nameMethod, file);
		return { name, aliases, className, java: file, methods: [...new Set(methods.map(({ name: methodName }) => methodName))].filter(methodName => methodName !== className) };
	});

	const sources = readAll("registerSource", "uniqueName");

	// other features of the Java project have sources too
	const otherSources = files.filter(file => !FEATURES.includes(file) && !file.startsWith(QUERY))
			.flatMap(file => findRegistered(read(file), "registerSource").map(className => ({ className, registeredBy: file })));

	return {
		  sources: sources.filter(({ name }) => REQUESTED_SOURCES.includes(name))
		, commands: readAll("registerCommand", "uniqueNameAndAliases")
		, functions: readAll("registerFunction", "uniqueName")
		, notRequestedSources: [
			  ...sources.filter(({ name }) => !REQUESTED_SOURCES.includes(name)).map(({ className, java }) => ({ className, registeredBy: FEATURES.find(feature => fs.readFileSync(path.join(root, feature), "utf8").includes(className)) ?? java }))
			, ...otherSources
		]
	};
}

/**************************************************************************************************************
 * Describes the tests of one class. Is used for the Java and for the JavaScript version.
 **************************************************************************************************************/
export function describeTests(tokens, isTest) {
	return readMethods(tokens).filter(isTest).map(({ name, tokens: body }) => ({
		  name
		, assertions: getAssertions(body).map(assertion => ({ ...assertion, literals: assertion.literals }))
		, strings: getStrings(body)
	}));
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function readTests(root) {
	return findJavaFiles(root, TESTS).map(file => {
		const tokens = readJava(fs.readFileSync(path.join(root, file), "utf8"));
		return {
			  className: path.basename(file, ".java")
			, java: file
			, methods: describeTests(tokens, ({ annotations }) => annotations.includes("Test"))
		};
	}).filter(({ methods }) => methods.length > 0);
}

/** The files that are read by the tests. */
export function readTestdata(root) {
	return fs.readdirSync(path.join(root, TESTS, "testdata"), { recursive: true, withFileTypes: true })
			.filter(entry => entry.isFile())
			.map(entry => ({ name: entry.name, hash: hash(fs.readFileSync(path.join(entry.parentPath, entry.name), "utf8").replaceAll("\r\n", "\n")) }));
}

/** Text that is executed as a query, in contrast to names of fields and other values. */
export const isQuery = text => /(^|\n|;)\s*\|\s*\w/.test(text) || /^\s*source\s/.test(text);

/**************************************************************************************************************
 * The content of docs/porting.json: strings and assertions are saved as hash, the queries itself are in the tests.
 **************************************************************************************************************/
export function createInventory(root) {
	return {
		// JSON has no comments
		  description: [
			  "Created by scripts/create-porting.mjs, do not change it by hand. The version for people is PORTING.md."
			, "sources, commands, functions: the components of the Java project, with the names of all methods."
			, "notRequestedSources: sources of the Java project that are not part of this version."
			, "tests: number of assertions and queries of every Java test. The hashes prove that texts are the same."
			, "testdata: the files that are read by the tests, with the hash of their content."
		]
		, ...readComponents(root)
		, tests: readTests(root).map(({ className, java, methods }) => ({
			  className, java
			, methods: methods.map(({ name, assertions, strings }) => ({
				  name
				, assertions: assertions.length
				, queries: strings.filter(isQuery).length
				, stringHashes: strings.map(hash)
				, assertionHashes: assertions.map(assertion => hash(JSON.stringify(assertion)))
			}))
		}))
		, testdata: readTestdata(root)
	};
}
