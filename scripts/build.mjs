/**************************************************************************************************************
 * Creates the files for a website:
 *   dist/cfwquery-core.js       the language, the display of results and the editor
 *   dist/cfwquery-manual.js     the manual with the pages of the folder docs, optional, needs the core
 *   dist/cfwquery.css           all css files in src, see src/index.css
 *   dist/cfwquery-bundle.js     all of the above and the external libraries in one file
 *
 * Every file is also created minified: *.min.js and *.min.css. The files *.min.js.map tell the developer tools of
 * the browser which line of the source code belongs to the minified code.
 *
 * The names also contain the version of package.json, like cfwquery-core-1.0.0.js. If it has changed, the build also
 * updates the names in the example pages, in README.md and in package.json. Files of other versions are not removed.
 *
 *   npm run build
 *   npm run build -- --check      only checks if the files are up to date
 *
 * The code works with a <script> tag (defines the global variable CFWQuery). The core and the manual also work with
 * require() in Node. External libraries are only included in the bundle.
 *
 * The files that are not minified do not contain the comments of the source code, and their libraries are minified.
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
import { EXAMPLE_PAGES } from "./hash.mjs";
import { addVersion, updateVersion, VERSION } from "./version.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isCheck = process.argv.includes("--check");
const read = file => fs.readFileSync(path.join(root, file), "utf8").replaceAll("\r\n", "\n");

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

/** Long texts are written in backticks: quotes and line breaks do not have to be escaped, what makes them smaller. */
const toTemplate = text => "`"+text.replace(/\\|`|\$\{/g, "\\$&")+"`";

const manualPages = createVirtual("virtual:manual-pages", "js", () =>
		"export default {"+Object.entries(readManualPages()).map(([file, html]) => JSON.stringify(file)+": "+toTemplate(html)).join(",\n")+"};");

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

/** The libraries are created as a separate part, as they are minified and the other code is not. */
const useLibraries = {
	name: "use-libraries"
	, setup(build) {
		build.onResolve({ filter: /^\.\/libraries\.js$/ }, () => ({ path: "libraries", namespace: "use-libraries" }));
		build.onLoad({ filter: /.*/, namespace: "use-libraries" }, () => ({ contents: "export const { libraries } = minifiedLibraries;", loader: "js" }));
	}
};

/** chartjs-plugin-zoom only needs it for gestures, which are not used. It is not loaded in index.html either. */
const withoutHammer = createVirtual("hammerjs", "js", () => "export default undefined;");

//--------------------------------------------------
// Start and end of the files
const createTitle = (text = "") => `/*!
 * CFWQuery v${VERSION} - query language of the Core Framework in pure JavaScript${text}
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

const extendCFWQuery = coreFile => `
(function(root, factory) {
	if(typeof module === "object" && module.exports) { module.exports = factory(require("./${coreFile}")); }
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
// Indentation
/**
 * esbuild writes two blanks for every level. Replaces them with a tab, except in templates, where they are a part
 * of the text.
 */
function useTabs(code) {
	const indent = text => text.replace(/\n( +)/g, (all, blanks) => "\n"+"\t".repeat(blanks.length / 2)+" ".repeat(blanks.length % 2));
	const templates = [];
	parse(code, { ecmaVersion: "latest", onToken: token => { if(token.type.label === "template") { templates.push(token); } } });

	let result = "";
	let position = 0;
	for(const { start, end } of templates) {
		result += indent(code.substring(position, start))+code.substring(start, end);
		position = end;
	}
	return result+indent(code.substring(position));
}

//--------------------------------------------------
// Build
const files = {};

const COMMON_OPTIONS = {
	  absWorkingDir: root
	, write: false
	, bundle: true
	, platform: "browser"
	// limited by the flag "v" of regular expressions, also mentioned in README.md and JavaRegex.js
	, target: ["chrome112", "edge112", "firefox116", "safari17"]
	, charset: "utf8"
	, legalComments: "none"
	, logLevel: "warning"
};

/**
 * Creates a file, its minified version and the map for it.
 * @param name of the file, like "cfwquery-core"
 * @param getOptions function(suffix) that returns the additional options, suffix is "" or ".min"
 */
async function build(name, entry, getOptions) {
	const create = (suffix, minifyOptions) => esbuild.build({
		  ...COMMON_OPTIONS
		, entryPoints: [path.join(root, entry)]
		, outfile: path.join(root, "dist", addVersion(name+suffix+".js"))
		, format: "cjs"
		, keepNames: true			// messages contain names of classes
		// things that are always a mistake stop the build
		, logOverride: {
			  "assign-to-constant": "error"
			, "assign-to-import": "error"
			, "duplicate-object-key": "error"
			, "duplicate-case": "error"
			, "import-is-undefined": "error"
		}
		, define: { "CFWQUERY_VERSION": JSON.stringify(VERSION) }
		, ...minifyOptions
		, ...getOptions(suffix)
	});
	const [readable, minified] = await Promise.all([create("", {}), create(".min", { minify: true, sourcemap: "linked" })]);

	files[addVersion(name+".js")] = useTabs(removeComments(readable.outputFiles[0].text));
	for(const { path: file, text } of minified.outputFiles) {
		files[path.basename(file)] = file.endsWith(".map") ? normalizeMap(text) : text;
	}
}

/** The map contains the source code. Makes it independent of the line breaks that are used on this computer. */
function normalizeMap(text) {
	const map = JSON.parse(text);
	map.sourcesContent = map.sourcesContent.map(code => code.replaceAll("\r\n", "\n"));
	return JSON.stringify(map);
}

async function minifyCSS(css) {
	const { code } = await esbuild.transform(css, { loader: "css", minify: true, target: COMMON_OPTIONS.target, charset: "utf8", legalComments: "inline" });
	return code;
}

/** Returns the content of cfwquery.css. */
async function buildCSS() {
	const { outputFiles } = await esbuild.build({
		  ...COMMON_OPTIONS
		, entryPoints: [path.join(root, "src/index.css")]
		, outfile: path.join(root, "dist/cfwquery.css")
		, banner: { css: createTitle() }
	});
	const css = outputFiles[0].text;
	files[addVersion("cfwquery.css")] = css;
	files[addVersion("cfwquery.min.css")] = await minifyCSS(css);
	return css;
}

/** Returns the minified code that defines the variable "minifiedLibraries", and the files it was created of. */
async function buildLibraries() {
	const { outputFiles, metafile } = await esbuild.build({
		  ...COMMON_OPTIONS
		, metafile: true
		, entryPoints: [path.join(root, "src/libraries.js")]
		, format: "iife"
		, globalName: "minifiedLibraries"
		, minify: true
		, plugins: [withoutHammer]
		// the libraries would register themselves at the module loader of the website
		, define: { "define": "undefined" }
	});
	return { code: outputFiles[0].text, inputs: Object.keys(metafile.inputs) };
}

const [libraries, css] = await Promise.all([buildLibraries(), buildCSS()]);

const styles = [read("node_modules/codemirror/lib/codemirror.css"), read("node_modules/codemirror/addon/hint/show-hint.css"), css].join("\n");
const minifiedStyles = await minifyCSS(styles);

await Promise.all([
	  build("cfwquery-core", "src/index.js", () => ({
		  banner: { js: createTitle()+DEFINE_CFWQUERY }
		, footer: { js: "return module.exports.default;\n});" }
	}))
	, build("cfwquery-manual", "src/manual/index.js", suffix => ({
		  plugins: [manualPages, useCore]
		, banner: { js: createTitle(", manual")+extendCFWQuery(addVersion("cfwquery-core"+suffix+".js")) }
		, footer: { js: "return core;\n});" }
	}))
	, build("cfwquery-bundle", "src/bundle.js", suffix => ({
		  plugins: [manualPages, useLibraries, createVirtual("virtual:bundle-styles", "js", () => "export default "+toTemplate(suffix === ".min" ? minifiedStyles : styles))]
		, banner: { js: createTitle(", with all libraries.\n * The licenses of the libraries are at the end of this file.")+DEFINE_CFWQUERY+"\n"+libraries.code }
		, footer: { js: "return module.exports.default;\n});\n/*!\n"+readLicenses(libraries.inputs)+"\n*/" }
	}))
]);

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

//--------------------------------------------------
// Files that contain the names with the version
for(const name of [...EXAMPLE_PAGES, "README.md", "package.json"]) {
	const file = path.join(root, name);
	const text = fs.readFileSync(file, "utf8");
	const updated = updateVersion(text);
	if(text === updated) { continue; }

	if(isCheck) {
		console.log(name+" does not use the version "+VERSION);
		isEverythingCurrent = false;
	}else {
		fs.writeFileSync(file, updated);
		console.log(name+": changed to version "+VERSION);
	}
}
process.exitCode = isEverythingCurrent ? 0 : 1;
