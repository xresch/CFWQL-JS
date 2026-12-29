/**************************************************************************************************************
 * Creates the files for a website:
 *   dist/cfwquery.js      the code in src and the manual pages of the folder docs
 *   dist/cfwquery.css     all css files in src, see src/index.css
 *
 *   npm run build
 *   npm run build -- --check      only checks if the files are up to date
 *
 * The code works with a <script> tag (defines the global variable CFWQuery) and with require() in Node.
 * External libraries are never included.
 *
 * @license MIT-License
 **************************************************************************************************************/
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const isCheck = process.argv.includes("--check");
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;

//--------------------------------------------------
// Folders of docs whose pages are part of the build
const MANUAL_FOLDERS = ["general", "sources", "commands", "functions"];

function readManualPages() {
	const pages = {};
	for(const folder of MANUAL_FOLDERS) {
		const directory = path.join(root, "docs", folder);
		if(!fs.existsSync(directory)) { continue; }
		for(const file of fs.readdirSync(directory).filter(name => name.endsWith(".html")).sort()) {
			pages[folder+"/"+file] = fs.readFileSync(path.join(directory, file), "utf8").replaceAll("\r\n", "\n");
		}
	}
	return pages;
}

const manualPagesPlugin = {
	name: "manual-pages"
	, setup(build) {
		build.onResolve({ filter: /^virtual:manual-pages$/ }, args => ({ path: args.path, namespace: "manual" }));
		build.onLoad({ filter: /.*/, namespace: "manual" }, () => ({ contents: JSON.stringify(readManualPages()), loader: "json" }));
	}
};

//--------------------------------------------------
// Build
const TITLE = `/*!
 * CFWQuery v${version} - query language of the Core Framework in pure JavaScript
 * Copyright (c) 2020 xresch, MIT License
 */`;

const result = await esbuild.build({
	  entryPoints: [
		  { in: path.join(root, "src/index.js"), out: "cfwquery" }
		, { in: path.join(root, "src/index.css"), out: "cfwquery" }
	]
	, outdir: path.join(root, "dist")
	, write: !isCheck
	, bundle: true
	, format: "cjs"
	, platform: "browser"
	// limited by the flag "v" of regular expressions, also mentioned in README.md and JavaRegex.js
	, target: ["chrome112", "edge112", "firefox116", "safari17"]
	, charset: "utf8"
	, keepNames: true			// messages contain names of classes
	, legalComments: "none"
	, define: { "CFWQUERY_VERSION": JSON.stringify(version) }
	, plugins: [manualPagesPlugin]
	, logLevel: isCheck ? "warning" : "info"
	// things that are always a mistake stop the build
	, logOverride: {
		  "assign-to-constant": "error"
		, "assign-to-import": "error"
		, "duplicate-object-key": "error"
		, "duplicate-case": "error"
		, "import-is-undefined": "error"
	}
	, banner: { css: TITLE, js: `${TITLE}
(function(root, factory) {
	if(typeof module === "object" && module.exports) { module.exports = factory(); }
	else { root.CFWQuery = factory(); }
})(typeof globalThis !== "undefined" ? globalThis : this, function() {
"use strict";
var module = { exports: {} };
var exports = module.exports;` }
	, footer: { js: `return module.exports.default;
});` }
});

if(result.errors.length > 0) { process.exit(1); }

if(isCheck) {
	let isEverythingCurrent = true;
	for(const { path: file, text } of result.outputFiles) {
		const isCurrent = fs.existsSync(file) && text === fs.readFileSync(file, "utf8");
		console.log("dist/"+path.basename(file)+" is "+(isCurrent ? "" : "not ")+"up to date");
		isEverythingCurrent &&= isCurrent;
	}
	process.exit(isEverythingCurrent ? 0 : 1);
}

for(const name of ["cfwquery.js", "cfwquery.css"]) {
	console.log("dist/"+name+": "+Math.round(fs.statSync(path.join(root, "dist", name)).size / 1024)+" KB");
}
