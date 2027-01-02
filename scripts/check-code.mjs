/**************************************************************************************************************
 * Finds mistakes in the code that only show up when a line is executed: names that do not exist, assignments
 * to constants, duplicated keys and so on. Also makes sure that text is never executed as code.
 *
 *   npm run check:code
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { ESLint } from "eslint";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const names = (...list) => Object.fromEntries(list.map(name => [name, "readonly"]));

const universal = names("console", "setTimeout", "clearTimeout", "performance", "TextEncoder", "TextDecoder", "btoa", "atob", "crypto", "URL", "URLSearchParams");
const browser = names("window", "document", "DOMParser", "XMLHttpRequest", "Blob", "navigator", "Node", "Element"
					, "HTMLElement", "Event", "MouseEvent", "requestAnimationFrame", "getComputedStyle", "ResizeObserver", "CustomEvent", "CFWQUERY_VERSION");
const node = names("process", "Buffer", "structuredClone", "setInterval", "clearInterval");

const rules = {
	  "no-undef": "error"
	, "no-const-assign": "error"
	, "no-dupe-keys": "error"
	, "no-dupe-class-members": "error"
	, "no-dupe-args": "error"
	, "no-dupe-else-if": "error"
	, "no-duplicate-case": "error"
	, "no-redeclare": "error"
	, "no-func-assign": "error"
	, "no-import-assign": "error"
	, "no-class-assign": "error"
	, "no-unreachable": "error"
	, "no-self-assign": "error"
	, "no-self-compare": "error"
	, "no-this-before-super": "error"
	, "constructor-super": "error"
	, "getter-return": "error"
	, "use-isnan": "error"
	, "valid-typeof": "error"
	, "no-use-before-define": ["error", { functions: false, classes: false, variables: false }]
	, "no-eval": "error"
	, "no-implied-eval": "error"
	, "no-new-func": "error"
	, "no-script-url": "error"
};

//--------------------------------------------------
// substring(from, to) with calculated positions: Java throws an exception if "to" is before "from", JavaScript
// swaps them. The code that has been taken over from Java has to use JavaString.substring().
const calculatedPositions = {
	"no-restricted-syntax": ["error", {
		  selector: "CallExpression[callee.property.name='substring'][arguments.length=2][callee.object.name!='JavaString'][arguments.0.type!='Literal']"
		, message: "Use JavaString.substring() for calculated positions"
	}]
};

const languageOptions = { ecmaVersion: 2025, sourceType: "module" };

const eslint = new ESLint({
	  cwd: root
	, overrideConfigFile: true
	, overrideConfig: [
		  { files: ["src/**/*.js"], languageOptions: { ...languageOptions, globals: { ...universal, ...browser } }, rules }
		, { files: ["src/commands/**", "src/core/**", "src/functions/**", "src/parse/**", "src/sources/**", "src/runtime/ported/**"], rules: calculatedPositions }
		, { files: ["test/**/*.js", "scripts/**/*.mjs"], languageOptions: { ...languageOptions, globals: { ...universal, ...node } }, rules: { ...rules, "no-script-url": "off" } }
		// parts of this script are executed in the page
		, { files: ["scripts/browser.mjs", "scripts/test-browser.mjs", "scripts/test-browser-examples.mjs", "scripts/test-browser-print.mjs"], languageOptions: { ...languageOptions, globals: { ...universal, ...node, ...browser, ...names("editor", "CFWQuery", "fetch", "WebSocket") } } }
		, { files: ["examples.js"], languageOptions: { ...languageOptions, sourceType: "script" }, rules }
	]
});

const results = await eslint.lintFiles(["src", "test", "scripts", "examples.js"]);
let count = 0;
for(const result of results) {
	for(const message of result.messages) {
		count++;
		console.log(path.relative(root, result.filePath).replaceAll("\\", "/")+":"+message.line+"  "+message.message+" ("+message.ruleId+")");
	}
}
console.log(results.length+" files checked, "+count+" problems");
process.exitCode = (count > 0) ? 1 : 0;
