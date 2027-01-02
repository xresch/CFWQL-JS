/**************************************************************************************************************
 * Creates a website with the built file and the external libraries, everything loaded like with <script> tags.
 *
 * jsdom does not draw anything: canvases get a context that ignores everything, sizes are always 0.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JSDOM, VirtualConsole } from "jsdom";
import fs from "node:fs";
import { afterEach } from "node:test";
import { addVersion } from "../../scripts/version.mjs";

const root = new URL("../../", import.meta.url);
const read = path => fs.readFileSync(new URL(path, root), "utf8");

const FILES = {
	  jQuery: "node_modules/jquery/dist/jquery.min.js"
	, moment: "node_modules/moment/min/moment.min.js"
	, Chart: "node_modules/chart.js/dist/chart.umd.js"
	, ChartDateAdapter: "node_modules/chartjs-adapter-moment/dist/chartjs-adapter-moment.min.js"
	, ChartAnnotation: "node_modules/chartjs-plugin-annotation/dist/chartjs-plugin-annotation.min.js"
	, ChartDataLabels: "node_modules/chartjs-plugin-datalabels/dist/chartjs-plugin-datalabels.min.js"
	, ChartZoom: "node_modules/chartjs-plugin-zoom/dist/chartjs-plugin-zoom.min.js"
	, CodeMirror: "node_modules/codemirror/lib/codemirror.js"
	, ShowHint: "node_modules/codemirror/addon/hint/show-hint.js"
};

export const ALL_LIBRARIES = Object.keys(FILES);
export const CHART_LIBRARIES = ALL_LIBRARIES.filter(name => name !== "CodeMirror" && name !== "ShowHint");

// Closed after every test, like the tab of a browser. The timers of a page that stays open keep the process alive
// forever, for example an editor with the focus has a blinking cursor.
const openWindows = [];
afterEach(() => { for(const window of openWindows.splice(0)) { window.close(); } });

const sources = new Map();
function source(path) {
	if(!sources.has(path)) { sources.set(path, read(path)); }
	return sources.get(path);
}

/** Context for a canvas: every method does nothing. */
function createContext(canvas) {
	const values = { canvas, measureText: text => ({ width: String(text).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }) };
	return new Proxy(values, {
		  get: (target, name) => (name in target) ? target[name] : () => ({ addColorStop: () => {} })
		, set: (target, name, value) => { target[name] = value; return true; }
	});
}

/**************************************************************************************************************
 * Adds everything to the window of jsdom that every browser has.
 **************************************************************************************************************/
function prepareWindow(window) {
	Object.assign(window, { TextEncoder, TextDecoder, structuredClone });
	// does not exist in jsdom, is used by Chart.js and the manual. Sizes never change, see simulateVisibility()
	window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
	const contexts = new WeakMap();
	window.HTMLCanvasElement.prototype.getContext = function() {
		if(!contexts.has(this)) { contexts.set(this, createContext(this)); }
		return contexts.get(this);
	};
	// Chart.js does not calculate anything for a chart without a size
	const getBox = window.Element.prototype.getBoundingClientRect;
	window.Element.prototype.getBoundingClientRect = function() {
		return this.matches(".cfwq-chart-canvas, canvas") ? { left: 0, top: 0, right: 600, bottom: 300, x: 0, y: 0, width: 600, height: 300 } : getBox.call(this);
	};
	window.document.createRange = () => {
		const range = new window.Range();
		range.getBoundingClientRect = () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 });
		range.getClientRects = () => [];
		return range;
	};
}

/**************************************************************************************************************
 * Elements get a size, which is 0 if they are hidden (attribute "hidden" or style "display: none") or not part of
 * the page. ResizeObserver reports the changes, like in a browser. Use it for the parameter beforeLoad.
 **************************************************************************************************************/
export function simulateVisibility(window) {
	const isVisible = element => element.isConnected && element.closest("[hidden], [style*='display: none']") === null;
	window.Element.prototype.getClientRects = function() { return isVisible(this) ? [this.getBoundingClientRect()] : []; };

	window.ResizeObserver = class {
		widths = new Map();
		constructor(callback) {
			this.callback = callback;
			new window.MutationObserver(() => this.report()).observe(window.document, { attributes: true, childList: true, subtree: true });
		}
		observe(element) { this.widths.set(element, 0); window.queueMicrotask(() => this.report()); }
		unobserve(element) { this.widths.delete(element); }
		disconnect() { this.widths.clear(); }
		report() {
			const entries = [];
			for(const [target, oldWidth] of this.widths) {
				const width = isVisible(target) ? 600 : 0;
				this.widths.set(target, width);
				if(width !== oldWidth) { entries.push({ target, contentRect: { width, height: width/2 } }); }
			}
			if(entries.length > 0) { this.callback(entries, this); }
		}
	};
}

/**************************************************************************************************************
 * @param libraries names of the libraries that should be loaded
 * @param beforeLoad function(window) that is called before the libraries are loaded
 * @param url address of the page, requests to other servers are only possible if they permit it
 * @param files the files of the folder dist that should be loaded, without the version
 * @return object: { window, document, CFWQuery, $, errors }, errors contains everything that was not caught
 **************************************************************************************************************/
export function createPage(libraries = ALL_LIBRARIES, { beforeLoad, url = "https://example.test/page", files = ["cfwquery-core.js", "cfwquery-manual.js"] } = {}) {

	const errors = [];
	const virtualConsole = new VirtualConsole();
	virtualConsole.on("jsdomError", error => errors.push(error));

	const dom = new JSDOM('<!DOCTYPE html><html><head></head><body><div id="target"></div></body></html>'
						, { url, runScripts: "outside-only", pretendToBeVisual: true, virtualConsole });
	const { window } = dom;
	openWindows.push(window);

	prepareWindow(window);
	beforeLoad?.(window);

	// jsdom does not load files of a <link>
	if(!files.some(file => file.startsWith("cfwquery-bundle"))) {
		const style = window.document.createElement("style");
		style.textContent = source(addVersion("dist/cfwquery.css"));
		window.document.head.append(style);
	}

	for(const name of libraries) { window.eval(source(FILES[name])); }
	for(const file of files) { window.eval(source(addVersion("dist/"+file))); }

	return { window, document: window.document, CFWQuery: window.CFWQuery, $: window.jQuery, errors, target: window.document.getElementById("target") };
}

/**************************************************************************************************************
 * Opens index.html or another page of the project. The libraries are the ones of the folder node_modules instead
 * of the ones of the CDN, if the page uses them. All other scripts are loaded in the order of the page.
 *
 * @param file name of the page
 * @param search the part of the address with the parameters, like "?a=1"
 * @param beforeLoad function(window) that is called before the scripts are loaded
 * @return object: { window, document, errors, evaluate }, evaluate(code) returns the value of a constant of the page
 **************************************************************************************************************/
export function openExamplePage({ file: pageFile = "index.html", search = "", beforeLoad } = {}) {

	const errors = [];
	const virtualConsole = new VirtualConsole();
	virtualConsole.on("jsdomError", error => errors.push(error));

	const scripts = [];
	let isUsingLibraries = false;
	const html = read(pageFile).replace(/<script(?: src="([^"]+)"[^>]*)?>([\s\S]*?)<\/script>/g, (all, file, code) => {
		if(file === undefined) { scripts.push(code); }
		else if(file.startsWith("https:")) { isUsingLibraries = true; }
		else { scripts.push(source(file)); }
		return "";
	});

	const { window } = new JSDOM(html, { url: "https://example.test/"+search, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole });
	openWindows.push(window);
	prepareWindow(window);
	beforeLoad?.(window);

	// as elements: constants can be used by the scripts that follow, like in a browser
	const execute = code => {
		const element = window.document.createElement("script");
		element.textContent = code;
		window.document.head.append(element);
	};
	for(const name of isUsingLibraries ? ALL_LIBRARIES : []) { execute(source(FILES[name])); }
	scripts.forEach(execute);

	return { window, document: window.document, errors, evaluate: code => window.eval(code) };
}

/** Text that would execute code if it was used as HTML. */
export const EVIL = '<img src=x onerror="window.isHacked=true"><script>window.isHacked=true</script>';

/** Creates a result like execute() does, for a single query. */
export function createResult(records, displaySettings = {}, others = {}) {
	return {
		  success: true
		, messages: []
		, payload: [{
			  execTimeMillis: 12, globals: {}, metadata: { name: "Test" }
			, detectedFields: [...new Set(records.flatMap(record => Object.keys(record)))]
			, displaySettings, records, ...others
		}]
	};
}
