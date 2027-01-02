/**************************************************************************************************************
 * Creates the list of everything that has been taken over from the Java project:
 *
 *   docs/porting.json    for check-gates.mjs
 *   docs/PORTING.md      for people
 *
 *   npm run porting
 *
 * Has to be placed in the Java project, because it reads the Java files. Everything is found in the Java files,
 * the descriptions of the differences are in the folder scripts/porting.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { formatJson } from "./format-json.mjs";
import { createInventory, hasJavaProject } from "./porting/inventory.mjs";
import { ADAPTED, REMOVED_METHODS, RENAMED } from "./porting/notes.mjs";
import { readJavaScript } from "./porting/tokens.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const project = path.resolve(root, "..");

if(!hasJavaProject(project)) {
	console.error("The Java project was not found in "+project+".");
	process.exit(1);
}

const inventory = createInventory(project);

//--------------------------------------------------
// Differences of components that do not exist would never be noticed
const components = [...inventory.sources, ...inventory.commands, ...inventory.functions];
for(const className of [...Object.keys(ADAPTED), ...Object.keys(REMOVED_METHODS)]) {
	if(!components.some(component => component.className === className)) { throw new Error("scripts/porting/notes.mjs: "+className+" is not a ported class."); }
}

//--------------------------------------------------
// Tables
const createTable = (header, rows) => ["| "+header.join(" | ")+" |", "|"+header.map(() => "---").join("|")+"|", ...rows.map(row => "| "+row.join(" | ")+" |")].join("\n");

const pages = Object.fromEntries(["sources", "commands", "functions"].map(folder => [folder, fs.readdirSync(path.join(root, "docs", folder))]));
const componentsWithoutPage = [];

/** Returns the value of a constant like: static NAME = "abs"; */
function findConstant(tokens, constant) {
	const index = tokens.findIndex((token, i) => token.value === constant && tokens[i-1]?.value === "static" && tokens[i+1]?.value === "=");
	return (tokens[index+2]?.type === "string") ? tokens[index+2].value : undefined;
}

/**************************************************************************************************************
 * The page of the manual is "function_{name}.html" by default, see descriptionHTML() in the base classes. If a
 * component uses another page, it is defined in its code in one of these two forms:
 *   "function_randomfrom.html"
 *   "function_"+CFWQueryFunctionGlobals.NAME+".html"
 * Short forms like g() do not define a page, they extend the class of the long form and use its page.
 **************************************************************************************************************/
function findPage(folder, className, componentName) {
	const tokens = readJavaScript(fs.readFileSync(path.join(root, "src", folder, className+".js"), "utf8"));
	let name = tokens.find(({ type, value }) => type === "string" && /^(source|command|function)_\w+\.html$/.test(value))?.value;
	if(name === undefined) {
		const start = tokens.findIndex(({ type, value }, i) => type === "string" && /^(source|command|function)_$/.test(value) && tokens[i+6]?.value === ".html");
		const constant = (start === -1) ? undefined : findConstant(tokens, tokens[start+4].value);
		if(constant !== undefined) { name = tokens[start].value+constant+".html"; }
	}
	const parent = tokens[tokens.findIndex(({ value }) => value === "extends")+1]?.value;
	if(name === undefined && fs.existsSync(path.join(root, "src", folder, parent+".js"))) { return findPage(folder, parent, componentName); }
	name ??= folder.slice(0, -1)+"_"+componentName+".html";

	// compared with the list of files, because Windows would also find a file with different upper and lower case
	if(!pages[folder].includes(name)) { componentsWithoutPage.push(className+" ("+name+")"); return "-"; }
	return "["+name+"]("+folder+"/"+name+")";
}

const createComponentTable = (folder, list, hasAliases) => createTable(
	  ["Name", ...(hasAliases ? ["Aliases"] : []), "File in src/"+folder, "Manual", "Status"]
	, list.map(({ name, aliases, className }) => [
		  "`"+name+"`"
		, ...(hasAliases ? [aliases.map(alias => "`"+alias+"`").join(", ") || "-"] : [])
		, className+".js"
		, findPage(folder, className, name)
		, (className in ADAPTED) ? "Adapted: "+ADAPTED[className] : "Ported"
	]));

const sum = (list, getNumber) => list.reduce((total, entry) => total + getNumber(entry), 0);
const countMethods = sum(inventory.tests, ({ methods }) => methods.length);
const countAdapted = components.filter(({ className }) => className in ADAPTED).length;

const markdown = `<!-- Created by scripts/create-porting.mjs, do not change it by hand. -->
# Porting from Java to JavaScript

Source: \`com.xresch.cfw.features.query\`, and the source \`web\` of \`com.xresch.cfw.extensions.web\`.

${createTable(["What", "Number"], [
	  ["Sources", inventory.sources.length+" ported, and `direct` is new"]
	, ["Commands", inventory.commands.length+", with "+sum(inventory.commands, ({ aliases }) => aliases.length)+" aliases"]
	, ["Functions", inventory.functions.length]
	, ["Status", (components.length - countAdapted)+" ported, "+countAdapted+" adapted"]
	, ["Test methods", countMethods+" in "+inventory.tests.length+" classes"]
	, ["Assertions", sum(inventory.tests, ({ methods }) => sum(methods, method => method.assertions))]
	, ["Query strings in the tests", sum(inventory.tests, ({ methods }) => sum(methods, method => method.queries))]
])}

- **Ported:** same behaviour as in Java. The chapter "Differences" contains the differences that apply to everything.
- **Adapted:** has an additional difference, for example because a browser has no access to a database.

\`npm run check:gates\` compares this list with the code, with the tests and with the Java project.

## Sources

${createComponentTable("sources", inventory.sources, false)}
| \`direct\` | CFWQuerySourceDirect.js | [source_direct.html](sources/source_direct.html) | New: reads the data passed with \`.data()\` |

The other sources of the Java project are not part of this version: ${inventory.notRequestedSources.map(({ className }) => className).sort().join(", ")}.

## Commands

${createComponentTable("commands", inventory.commands, true)}

The command \`nomessage\` is disabled in the Java project, and therefore not available in JavaScript as well.

## Functions

${createComponentTable("functions", inventory.functions, false)}

## Methods That Do Not Exist in JavaScript

All other methods of the classes above exist, either in the class itself or in its base class. They have the same name, except for the ones in the next chapter.

${Object.entries(REMOVED_METHODS).flatMap(([className, methods]) => Object.entries(methods).map(([method, reason]) => "- `"+className+"."+method+"()`: "+reason)).join("\n")}

## Names That Are Shorter in JavaScript

Applies to all classes, so that the files load faster.

${createTable(["Java", "JavaScript"], Object.entries(RENAMED).map(names => names.map(name => "`"+name+"`")))}

${fs.readFileSync(path.join(root, "scripts/porting/deviations.md"), "utf8").replaceAll("\r\n", "\n").trim()}

## Test Methods

Every test method of the Java project, with the number of assertions and query strings.

${inventory.tests.map(({ className, methods }) => "### "+className+"\n\n"+createTable(["Method", "Assertions", "Queries"], methods.map(({ name, assertions, queries }) => [name, assertions, queries]))).join("\n\n")}
`;

findPage("sources", "CFWQuerySourceDirect");
if(componentsWithoutPage.length > 0) {
	console.error("No page of the manual was found for: "+componentsWithoutPage.join(", "));
	process.exit(1);
}

fs.writeFileSync(path.join(root, "docs/porting.json"), formatJson(inventory)+"\n");
fs.writeFileSync(path.join(root, "docs/PORTING.md"), markdown);
console.log("docs/PORTING.md and docs/porting.json: "+inventory.sources.length+" sources, "+inventory.commands.length+" commands, "
			+inventory.functions.length+" functions, "+countMethods+" test methods");
