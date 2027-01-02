/**************************************************************************************************************
 * Creates the files for a website:
 *   dist/cfwquery-core.js       the language, the display of results and the editor
 *   dist/cfwquery-manual.js     the manual with the pages of the folder docs, optional, needs the core
 *   dist/cfwquery.css           all css files in src, see src/index.css
 *   dist/cfwquery-bundle.js     all of the above and the external libraries in one file
 *
 *   npm run build
 *   npm run build -- --check      only checks if the files are up to date
 *
 * The code works with a <script> tag (defines the global variable CFWQuery). The core and the manual also work with
 * require() in Node. External libraries are only included in the bundle.
 *
 * The comments of the source code are not part of the files, they would be a third of their size.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { parse } from "acorn";
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isCheck = process.argv.includes("--check");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n");
const version = JSON.parse(read("package.json")).version;

//--------------------------------------------------
// Folders of docs whose pages are part of the manual
const MANUAL_FOLDERS = ["general", "sources", "commands", "functions"];

function readManualPages() {
	const pages = {};
	for(const folder of MANUAL_FOLDERS) {
		if(!fs.existsSync(path.join(root, "docs", folder))) { continue; }
		for(const file of fs.readdirSync(path.join(root, "docs", folder)).filter(name => name.endsWith(".html")).sort()) {
			pages[folder+"/"+file] = read("docs/"+folder+"/"+file);
		}
	}
	return pages;
}

//--------------------------------------------------
// Libraries in the bundle
/**
 * The licenses have to be part of every copy.
 * @param inputs the files the bundle was created of, like "node_modules/jquery/dist/jquery.js"
 */
function readLicenses(inputs) {
	const libraries = new Set(inputs.map(file => /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(file)?.[1]).filter(name => name !== undefined));
	return [...libraries].sort().map(name => {
		const folder = "node_modules/"+name;
		const license = fs.readdirSync(path.join(root, folder)).find(file => /^license/i.test(file));
		if(license === undefined) { throw new Error("The license of "+name+" was not found."); }
		return "---------- "+name+" "+JSON.parse(read(folder+"/package.json")).version+" ----------\n\n"+read(folder+"/"+license).trim();
	}).join("\n\n").replaceAll("*/", "* /");
}

//--------------------------------------------------
// Plugins
/** Creates a module out of a function that returns its content. */
const createVirtual = (name, loader, getContents) => ({
	name
	, setup(build) {
		build.onResolve({ filter: new RegExp("^"+name+"$") }, args => ({ path: args.path, namespace: name }));
		build.onLoad({ filter: /.*/, namespace: name }, () => ({ contents: getContents(), loader }));
	}
});

const manualPages = createVirtual("virtual:manual-pages", "json", () => JSON.stringify(readManualPages()));

/**
 * The manual uses the classes of the core that is loaded in the page, and not a copy of them: there must only be
 * one registry with the commands. A class that is missing in internals.js stops the build.
 */
const useCore = {
	name: "use-core"
	, setup(build) {
		const folder = path.join(root, "src/manual");
		build.onResolve({ filter: /^\.\.?\// }, args => {
			const isManual = path.resolve(args.resolveDir, args.path).startsWith(folder+path.sep);
			return (args.kind === "entry-point" || isManual) ? undefined : { path: "core", namespace: "use-core" };
		});
		build.onLoad({ filter: /.*/, namespace: "use-core" }, () => {
			const names = [...read("src/internals.js").matchAll(/^export \{([^}]*)\}/gm)].flatMap(([, list]) => list.split(",").map(name => name.trim()));
			return { contents: "export const CFWQuery = core;\nexport const { "+names.join(", ")+" } = core.internals;", loader: "js" };
		});
	}
};

/** chartjs-plugin-zoom only needs it for gestures, which are not used. It is not loaded in index.html either. */
const withoutHammer = createVirtual("hammerjs", "js", () => "export default undefined;");

//--------------------------------------------------
// Start and end of the files
const createTitle = (text = "") => `/*!
 * CFWQuery v${version} - query language of the Core Framework in pure JavaScript${text}
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 */`;

const START = `
"use strict";
var module = { exports: {} };
var exports = module.exports;`;

const DEFINE_CFWQUERY = `
(function(root, factory) {
	if(typeof module === "object" && module.exports) { module.exports = factory(); }
	else { root.CFWQuery = factory(); }
})(typeof globalThis !== "undefined" ? globalThis : this, function() {`+START;

const EXTEND_CFWQUERY = `
(function(root, factory) {
	if(typeof module === "object" && module.exports) { module.exports = factory(require("./cfwquery-core.js")); }
	else if(root.CFWQuery === undefined) { throw new Error("Load the file cfwquery-core.js before cfwquery-manual.js."); }
	else { factory(root.CFWQuery); }
})(typeof globalThis !== "undefined" ? globalThis : this, function(core) {`+START;

//--------------------------------------------------
// Comments
/**
 * Removes all comments except the title, which starts with "/*!". Lines that only contain a comment are removed
 * completely. The parser makes sure that texts and regular expressions that look like a comment are not changed.
 */
function removeComments(code) {
	const comments = [];
	parse(code, { ecmaVersion: "latest", onComment: comments });

	let result = "";
	let position = 0;
	for(const { value, start, end } of comments) {
		if(value.startsWith("!")) { continue; }

		const before = code.substring(position, start);
		const isEndOfLine = code[end] === "\n";
		const isWholeLine = isEndOfLine && /(^|\n)[ \t]*$/.test(before);
		result += isEndOfLine ? before.replace(/[ \t]+$/, "") : before;
		position = isWholeLine ? end + 1 : end;
	}
	return result+code.substring(position);
}

//--------------------------------------------------
// Build
const files = {};

async function build(name, entry, options) {
	const { outputFiles, metafile } = await esbuild.build({
		  absWorkingDir: root
		, metafile: true
		, entryPoints: [path.join(root, entry)]
		, outfile: path.join(root, "dist", name)
		, write: false
		, bundle: true
		, format: "cjs"
		, platform: "browser"
		// limited by the flag "v" of regular expressions, also mentioned in README.md and JavaRegex.js
		, target: ["chrome112", "edge112", "firefox116", "safari17"]
		, charset: "utf8"
		, keepNames: true			// messages contain names of classes
		, legalComments: "none"
		, logLevel: "warning"
		// things that are always a mistake stop the build
		, logOverride: {
			  "assign-to-constant": "error"
			, "assign-to-import": "error"
			, "duplicate-object-key": "error"
			, "duplicate-case": "error"
			, "import-is-undefined": "error"
		}
		, ...options
		, define: { "CFWQUERY_VERSION": JSON.stringify(version), ...options.define }
	});
	const { text } = outputFiles[0];
	files[name] = name.endsWith(".js") ? removeComments(text) : text;
	return Object.keys(metafile.inputs);
}

await Promise.all([
	  build("cfwquery.css", "src/index.css", { banner: { css: createTitle() } })
	, build("cfwquery-core.js", "src/index.js", {
		  banner: { js: createTitle()+DEFINE_CFWQUERY }
		, footer: { js: "return module.exports.default;\n});" }
	})
	, build("cfwquery-manual.js", "src/manual/index.js", {
		  plugins: [manualPages, useCore]
		, banner: { js: createTitle(", manual")+EXTEND_CFWQUERY }
		, footer: { js: "return core;\n});" }
	})
]);

const styles = createVirtual("virtual:bundle-styles", "text", () =>
		[read("node_modules/codemirror/lib/codemirror.css"), read("node_modules/codemirror/addon/hint/show-hint.css"), files["cfwquery.css"]].join("\n"));

const inputs = await build("cfwquery-bundle.js", "src/bundle.js", {
	  plugins: [manualPages, styles, withoutHammer]
	// the libraries would register themselves at the module loader of the website
	, define: { "define": "undefined" }
	, banner: { js: createTitle(", with all libraries.\n * The licenses of the libraries are at the end of this file.")+DEFINE_CFWQUERY }
	, footer: { js: "return module.exports.default;\n});" }
});
files["cfwquery-bundle.js"] += "/*!\n"+readLicenses(inputs)+"\n*/\n";

//--------------------------------------------------
// Compare or Save
let isEverythingCurrent = true;
for(const [name, text] of Object.entries(files).sort()) {
	const file = path.join(root, "dist", name);
	if(isCheck) {
		const isCurrent = fs.existsSync(file) && text === fs.readFileSync(file, "utf8");
		console.log("dist/"+name+" is "+(isCurrent ? "" : "not ")+"up to date");
		isEverythingCurrent &&= isCurrent;
	}else {
		fs.writeFileSync(file, text);
		console.log("dist/"+name+": "+Math.round(Buffer.byteLength(text) / 1024)+" KB");
	}
}
process.exitCode = isEverythingCurrent ? 0 : 1;
