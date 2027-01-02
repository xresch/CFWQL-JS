/**************************************************************************************************************
 * Opens index.html in an installed Chrome or Edge and uses it like a person: writes in the editor, executes the
 * examples of the API and opens the manual. Needs internet access for the libraries. The example queries are
 * checked by test-browser-examples.mjs.
 *
 *   npm run test:browser
 *
 * The browser runs without a window and with its own empty profile, and is ended afterwards. The pictures are
 * saved in the folder .tools/browser, to check by eye what the tests in the folder test cannot see.
 *
 * Every topic has its own function, they are executed one after another at the end of this file.
 *
 * Functions that are passed to run() are executed in the page, all others in Node.js. The ones in the page
 * cannot use anything from this file, except for their parameters.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { startMockServer } from "../test/support/mockServer.js";
import { createChecks, MIN_COLORED, output, root, startBrowser, wait, waitFor } from "./browser.mjs";
import { addVersion } from "./version.mjs";

const checks = createChecks();
const { check, problems } = checks;

const browser = await startBrowser(90);
const { send, run, takePicture, press, addCountColored, openExamplePage, errors, loaded } = browser;

/** Width of a phone in pixels. */
const PHONE_WIDTH = 390;

/** Creates a chart with multiple lines, more parameters can be added at the end. */
const CHART_QUERY = "| source random type=series records=120 seriesCount=3 | chart by=[WAREHOUSE, ITEM] x=TIME y=COUNT height='220px' ";

//#############################################################################################################
// Mouse, Keyboard and Screen
//#############################################################################################################

const pressEnter = () => press("Enter", "Enter", 13);
const pressEscape = () => press("Escape", "Escape", 27);

const CONTROL = 2;
const pressControlEnter = () => press("Enter", "Enter", 13, CONTROL);
const pressControlSpace = () => press(" ", "Space", 32, CONTROL);

/** Clicks with the mouse on a position of the page. */
async function clickAt(x, y) {
	for(const type of ["mousePressed", "mouseReleased"]) {
		await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
	}
}

/*****************************************************************************************************
 * Clicks with the mouse on the center of an element, and checks that nothing covers it.
 *
 * @param selector of the element
 * @param text that is contained in the element, if the selector finds more than one
 *****************************************************************************************************/
async function click(selector, text = "") {
	const { x, y, isOnTop } = await run((elements, content) => {
		const element = [...document.querySelectorAll(elements)]
				.find(candidate => (candidate.textContent || candidate.title).includes(content) && candidate.offsetHeight > 0);
		const box = element.getBoundingClientRect();
		const center = { x: box.left+box.width/2, y: box.top+box.height/2 };
		return { ...center, isOnTop: element.contains(document.elementFromPoint(center.x, center.y)) };
	}, selector, text);

	check("'"+(text || selector)+"' can be clicked", isOnTop);
	await clickAt(x, y);
}

const setScreen = (width, height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
const showAsPhone = () => setScreen(PHONE_WIDTH, 844);
const resetScreen = () => send("Emulation.clearDeviceMetricsOverride");

const scrollToTop = () => run(() => window.scrollTo(0, 0));

/** Opens a tab of the page: editor, api, manual or github. */
const openTab = name => run(tab => document.getElementById("tab-"+tab).click(), name);

//#############################################################################################################
// Editor
//#############################################################################################################

/** Writes a query into the editor, executes it and waits for the result. */
const executeQuery = query => run(async text => {
	editor.setQuery(text);
	await editor.execute();
}, query);

const toggleFullscreen = isFullscreen => run(value => editor.toggleFullscreen(value), isFullscreen);

/** Executed in the page: returns the height of the field for the query. */
const readEditorHeight = () => document.querySelector(".cfwq-editor-field .CodeMirror").offsetHeight;

/** Waits until the page is loaded and the editor shows a result. */
const waitForResult = () => waitFor("result", () => run(() => {
	const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
	const hasResult = document.querySelector("#editor .cfwq-result") !== null;
	return document.readyState === "complete" && !isBusy && hasResult;
}));

/*****************************************************************************************************
 * Adds a check that shows the state if it fails.
 *
 * @param state object with everything that has been read from the page
 *****************************************************************************************************/
function checkState(description, isOk, state) {
	check(description, isOk, JSON.stringify(state));
}

/** Is true if every number is zero, a difference of one pixel is allowed. */
const areZero = numbers => numbers.every(number => Math.abs(number) <= 1);

//#############################################################################################################
// Start
//#############################################################################################################

/*****************************************************************************************************
 * Opens the page and checks that all libraries are loaded.
 *****************************************************************************************************/
async function checkStart() {
	//-------------------------------------------
	// Open the page
	await openExamplePage();
	// a tab without the field for the data, there is more space for the editor
	await run(() => document.getElementById("example-tab-display").click());

	const { product } = await send("Browser.getVersion");
	console.log(product+"\n");

	//-------------------------------------------
	// Check the libraries
	const libraries = loaded.filter(({ url, status }) => url.startsWith("https://cdn.jsdelivr.net/") && status === 200);
	check("libraries are loaded from the CDN"
		, libraries.length === 11
		, loaded.map(({ url, status }) => status+" "+url).join("\n"));

	//-------------------------------------------
	// Check the height of the editor
	// the styles of CodeMirror and CFWQuery work together: the area for the text has at least 130 pixels
	const height = await run(readEditorHeight);
	check("height of the editor", height >= 130 && height <= 500, height+" pixels");
}

//#############################################################################################################
// Charts
//#############################################################################################################

const HIDDEN_ELEMENT = "hidden element";
const LATER_ELEMENT = "element that is added later";

const CHART_TYPES = ["line", "steppedline", "area", "steppedarea", "bar", "scatter"
					, "sparkline", "sparkarea", "sparkbar", "pie", "doughnut", "polar"];

/** Name and query of all charts. */
const CHARTS = {
	  ...Object.fromEntries(CHART_TYPES.map(type => [type, CHART_QUERY+"type="+type]))
	, gantt: "| source direct | chart type=gantt by=[TASK] x=START y=END height='220px'"
	, "zoom, date adapter": CHART_QUERY+"zoom=true"
	, annotations: CHART_QUERY+"type=area thresholds=[ [0, 50, 'cfw-green', 'Good'], [50, null, 'cfw-red', 'Bad'] ]"
	, "point labels": CHART_QUERY+"pointlabels=true"
	, stacked: CHART_QUERY+"type=bar stacked=true"
	, multichart: CHART_QUERY+"multichart=true multicharttitle=true multichartcolumns=2 height='150px' showlegend=false"
	// Chart.js draws nothing if there is not enough space for the names around a radar
	, radar: "| source random type=series records=120 seriesCount=5 | chart type=radar by=[ITEM] x=TIME y=COUNT height='400px'"
	, [HIDDEN_ELEMENT]: CHART_QUERY+"type=area"
	, [LATER_ELEMENT]: CHART_QUERY+"type=area"
};

/** Executed in the page: adds an area above the page that contains all charts. */
const createGallery = (queries, hiddenElement, laterElement) => {
	//-------------------------------------------
	// Create the area
	const gallery = document.createElement("div");
	gallery.id = "gallery";
	gallery.style.cssText = "display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; padding: 10px";
	document.body.prepend(gallery);

	const tasks = [
		  { TASK: "a", START: 1700000000000, END: 1700000500000 }
		, { TASK: "b", START: 1700000300000, END: 1700000900000 }
	];

	for(const [name, query] of Object.entries(queries)) {
		//-------------------------------------------
		// Create the elements
		const cell = document.createElement("div");
		cell.textContent = name;
		gallery.append(cell);

		const target = document.createElement("div");
		target.dataset.chart = name;
		if(name === hiddenElement) { target.style.display = "none"; }
		if(name !== laterElement) { cell.append(target); }

		//-------------------------------------------
		// Create the chart
		new CFWQuery(query).data(tasks).execute(target);

		//-------------------------------------------
		// Show the element afterwards
		if(name === hiddenElement) { setTimeout(() => { target.style.display = ""; }, 200); }
		if(name === laterElement) { setTimeout(() => cell.append(target), 200); }
	}
};

/** Executed in the page: returns the number of colored pixels of a chart, and its messages. */
const readChart = name => {
	const target = [...document.querySelectorAll("[data-chart]")].find(element => element.dataset.chart === name);
	return {
		  pixels: [...target.querySelectorAll("canvas")].map(window.countColored)
		, messages: [...target.querySelectorAll(".cfwq-message")].map(element => element.textContent)
	};
};

/*****************************************************************************************************
 * Draws every type of chart. The tests in the folder test can't check if something is drawn.
 *****************************************************************************************************/
async function checkCharts() {
	const MAX_ATTEMPTS = 10;

	//-------------------------------------------
	// Draw the charts
	await run(createGallery, CHARTS, HIDDEN_ELEMENT, LATER_ELEMENT);
	await wait(1800);
	const chartErrors = [...errors];

	//-------------------------------------------
	// Check every chart
	for(const name of Object.keys(CHARTS)) {
		const isMultichart = (name === "multichart");
		const minCharts = isMultichart ? 3 : 1;
		const minPixels = isMultichart ? 200 : MIN_COLORED;

		// charts are drawn step by step, a slow computer needs more time
		let state;
		let isDrawn = false;
		for(let i = 0; i < MAX_ATTEMPTS && !isDrawn; i++) {
			if(i > 0) { await wait(200); }
			state = await run(readChart, name);
			isDrawn = state.pixels.length >= minCharts && state.pixels.every(count => count > minPixels);
		}
		checkState("chart '"+name+"'", isDrawn && state.messages.length === 0, state);
	}
	check("no errors while drawing the charts", chartErrors.length === 0, chartErrors.join("\n"));
}

/*****************************************************************************************************
 * Uses the mouse to show the tooltip of a chart, and to zoom into it.
 *****************************************************************************************************/
async function checkZoom() {
	//-------------------------------------------
	// Find the position of the chart
	const area = await run(() => {
		const canvas = [...document.querySelectorAll("[data-chart]")]
				.find(element => element.dataset.chart.startsWith("zoom"))
				.querySelector("canvas");
		canvas.scrollIntoView({ block: "center" });
		const box = canvas.getBoundingClientRect();
		// the space for the legend and the labels depends on the random names, only the part with the lines has a tooltip
		const lines = globalThis.Chart.getChart(canvas).chartArea;
		return { left: box.left, width: box.width, middle: box.top+(lines.top+lines.bottom)/2 };
	});

	/** The position is a number from 0 (left) to 1 (right). */
	const mouse = (type, position, others = {}) => send("Input.dispatchMouseEvent", {
		  type
		, x: area.left + area.width*position
		, y: area.middle
		, button: "left"
		, clickCount: 1
		, ...others
	});

	//-------------------------------------------
	// Tooltip
	await mouse("mouseMoved", 0.4, { button: "none" });
	await wait(200);
	const hasTooltip = await run(() => [...document.querySelectorAll("[class*=cfwq-chart-tooltip], [class*=tooltip]")]
			.some(element => element.textContent.length > 5 && element.offsetHeight > 0));
	check("the chart has a tooltip", hasTooltip);

	//-------------------------------------------
	// Zoom
	await mouse("mousePressed", 0.4);
	for(const position of [0.45, 0.55, 0.65, 0.7]) {
		await mouse("mouseMoved", position, { buttons: 1 });
		await wait(30);
	}
	await mouse("mouseReleased", 0.7);
	await waitFor("button to reset the zoom", () => run(() => document.querySelector("#gallery .cfwq-zoom-reset") !== null));
	check("a chart can be zoomed with the mouse", true);
}

/** Takes a picture of all charts, and removes them from the page. */
async function removeCharts() {
	const { cssContentSize } = await send("Page.getLayoutMetrics");
	await scrollToTop();

	const height = Math.min(cssContentSize.height, 1800);
	const { data } = await send("Page.captureScreenshot", {
		  format: "png"
		, captureBeyondViewport: true
		, clip: { x: 0, y: 0, width: cssContentSize.width, height, scale: 1 }
	});
	fs.writeFileSync(path.join(output, "charts.png"), Buffer.from(data, "base64"));
	await run(() => document.getElementById("gallery").remove());
}

//#############################################################################################################
// Write and Execute Queries
//#############################################################################################################

/*****************************************************************************************************
 * Writes queries with the keyboard, executes one and chooses a suggestion.
 *****************************************************************************************************/
async function checkWriting() {
	//-------------------------------------------
	// Execute a query
	await run(() => { editor.setQuery(""); editor.focus(); });
	await send("Input.insertText", { text: "| source empty | set TYPED = 'from the keyboard'" });
	await pressControlEnter();
	await waitFor("result of Ctrl + Enter", () => run(() =>
		document.querySelector("#editor .cfwq-editor-results").textContent.includes("from the keyboard")));
	check("Ctrl + Enter executes the query", true);

	const countHighlighted = await run(() => document.querySelectorAll("#editor .CodeMirror [class*=cm-]").length);
	check("the query is highlighted", countHighlighted >= 3);

	//-------------------------------------------
	// Open the suggestions
	await run(() => { editor.setQuery(""); editor.focus(); });
	await send("Input.insertText", { text: "| sor" });
	await pressControlSpace();
	await waitFor("suggestions", () => run(() => document.querySelector(".CodeMirror-hints") !== null));
	const hints = await run(() => [...document.querySelectorAll(".CodeMirror-hint")].map(element => element.textContent));
	check("Ctrl + Space shows suggestions", hints.some(hint => hint.includes("sort")), hints.join());
	await takePicture("suggestions");

	//-------------------------------------------
	// Choose a suggestion
	await pressEnter();
	await waitFor("chosen suggestion", () => run(() => editor.getQuery().includes("sort")));
	check("a suggestion can be chosen", true);
	await pressEscape();
}

/** Executed in the page: executes a query, and watches the page while it is running. */
const watchExecution = async query => {
	editor.setQuery(query);

	const start = performance.now();
	const angles = new Set();
	const state = { longestBreak: 0, frames: 0, text: null, rows: 0 };
	let last = start;
	let isRunning = true;

	// the browser calls this before it draws the page, if the page is not blocked by the query
	const onFrame = () => {
		if(!isRunning) { return; }
		state.longestBreak = Math.max(state.longestBreak, performance.now() - last);
		last = performance.now();
		state.frames++;

		const cog = document.querySelector("#editor .cfwq-loader .cfwq-icon-cog");
		if(cog !== null) {
			state.text = cog.closest(".cfwq-loader").textContent;
			state.size = cog.offsetWidth;
			angles.add(getComputedStyle(cog).transform);
		}
		requestAnimationFrame(onFrame);
	};
	requestAnimationFrame(onFrame);

	document.querySelector("#editor .cfwq-execute").click();
	while(editor.isExecuting) { await new Promise(resolve => setTimeout(resolve, 10)); }
	isRunning = false;

	return {
		  ...state
		, angles: angles.size
		, millis: performance.now() - start
		, rows: document.querySelectorAll("#editor .cfwq-results tbody tr").length
		, hasLoader: document.querySelector("#editor .cfwq-loader") !== null
	};
};

/*****************************************************************************************************
 * The page reacts while a query is running: it is drawn regularly, and shows a spinning cog.
 *****************************************************************************************************/
async function checkLongQueries() {
	//-------------------------------------------
	// Queries that need some time
	const server = await startMockServer();
	const manyFields = Array.from({ length: 24 }, (value, i) => "| set F"+i+"=VALUE*"+i+" ").join("");
	const QUERIES = {
		  "a slow web server": "| source web url='"+server.url+"/slow?millis=1500'"
		, "many records": "| source random records=50000 "+manyFields+"| stats by=FIRSTNAME avg(F23) "
	};

	try {
		for(const [name, query] of Object.entries(QUERIES)) {
			//-------------------------------------------
			// Execute the query
			const running = run(watchExecution, query);
			await wait(300);
			if(name === "a slow web server") { await takePicture("loading"); }
			const state = await running;

			//-------------------------------------------
			// Check the page
			const isReacting = state.rows > 0
					&& state.millis > 400
					&& state.longestBreak < state.millis / 2
					&& state.frames >= 10;
			checkState("the page reacts: "+name, isReacting, state);

			const isSpinning = state.text === "Loading ..."
					&& state.size > 15
					&& state.angles >= 8
					&& !state.hasLoader;
			checkState("the cog spins: "+name, isSpinning, state);
		}
	}finally {
		await server.stop();
	}
}

//#############################################################################################################
// Size of the Results
//#############################################################################################################

/*****************************************************************************************************
 * A table with more columns than there is space for: the numbers are not squashed, and only the table
 * can be scrolled.
 *****************************************************************************************************/
async function checkLargeTable() {
	//-------------------------------------------
	// Create the table
	await run(() => {
		editor.setQuery("| source random records=100 type=rpgcharacters");
		editor.execute();
	});
	await waitFor("the large table", () => run(() => {
		const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
		return !isBusy && document.querySelectorAll("#editor thead th").length > 100;
	}));

	//-------------------------------------------
	// Read the sizes
	const state = await run(() => {
		const numbers = [...document.querySelectorAll("#editor tbody .cfwq-format")]
				.filter(element => /^\d+$/.test(element.textContent));
		const hasMultipleLines = element => element.offsetHeight > 1.8 * parseFloat(getComputedStyle(element).fontSize);
		const wrapper = document.querySelector("#editor .cfwq-table-wrapper");
		return {
			  numbers: numbers.length
			, squashed: numbers.filter(hasMultipleLines).length
			, canScroll: wrapper.scrollWidth > wrapper.clientWidth
			, isTooWide: document.documentElement.scrollWidth > window.innerWidth
		};
	});

	//-------------------------------------------
	// Check the sizes
	const isOk = state.numbers > 1000
			&& state.squashed === 0
			&& state.canScroll
			&& !state.isTooWide;
	checkState("numbers of a large table are on one line, and the table can be scrolled", isOk, state);
	await scrollToTop();
	await takePicture("large-table");
}

const SERIES_QUERY = `| source random type=series seriesCount=1
| set COUNT = random(0, 100, 50)
| forwardfill "COUNT"
| chart
	by= meta(BY)
	x=TIME
	y=["COUNT"]`;

const STATUSMAP_QUERY = `| source random records=2000
| remove _source
| formatrecord
	[(VALUE >= 80), "cfw-red"]
	[(VALUE >= 40), "cfw-yellow"]
	[(VALUE >= 0), "cfw-green"]
| sort VALUE reverse=true
| formatfield
	VALUE=postfix,"%"
	VALUE=css,"font-size","24px"
| display
	as=statusmap`;

/** Results without a defined height, and the selector of the element that is measured. */
const RESULTS_WITHOUT_HEIGHT = {
	  chart: { query: SERIES_QUERY, selector: "canvas" }
	, statusmap: { query: STATUSMAP_QUERY+"\n\tmenu=false", selector: ".cfwq-statusmap" }
	, "statusmap with menu": { query: STATUSMAP_QUERY, selector: ".cfwq-statusmap" }
};

/*****************************************************************************************************
 * Results without a defined height get a default height in the editor.
 *****************************************************************************************************/
async function checkDefaultHeight() {
	for(const [name, { query, selector }] of Object.entries(RESULTS_WITHOUT_HEIGHT)) {
		const heights = [];

		// the second result replaces the first one, the third one is shown in fullscreen
		for(const isFullscreen of [false, false, true]) {
			//-------------------------------------------
			// Execute the query
			await run(async (text, fullscreen) => {
				editor.setQuery(text);
				editor.toggleFullscreen(fullscreen);
				await editor.execute();
			}, query, isFullscreen);
			await wait(300);

			//-------------------------------------------
			// Read the height
			heights.push(await run(content => {
				const element = document.querySelector("#editor .cfwq-editor-results "+content);
				return Math.round(element?.getBoundingClientRect().height ?? 0);
			}, selector));

			//-------------------------------------------
			// Take a picture
			if(!isFullscreen) {
				await run(() => document.querySelector("#editor .cfwq-editor-results").scrollIntoView({ block: "end" }));
			}
			await takePicture("height-"+name.replaceAll(" ", "-")+(isFullscreen ? "-fullscreen" : ""));
		}
		await toggleFullscreen(false);
		await scrollToTop();
		check("default height of the results: "+name, heights.every(height => height >= 310 && height <= 600), heights.join());
	}
}

/*****************************************************************************************************
 * The element of a website can define the height of the results.
 *****************************************************************************************************/
async function checkHeightOfElement() {
	//-------------------------------------------
	// Show the results in elements with different styles
	const { query, selector } = RESULTS_WITHOUT_HEIGHT.statusmap;
	const heights = await run(async (text, content) => {
		const result = {};
		for(const style of ["", "min-height: 100px", "height: 500px", "height: 200px"]) {
			const target = document.createElement("div");
			target.style.cssText = style;
			document.body.prepend(target);
			new CFWQuery(text).execute(target);
			await new Promise(resolve => setTimeout(resolve, 200));
			result[style] = {
				  element: target.offsetHeight
				, results: Math.round(target.querySelector(content).getBoundingClientRect().height)
			};
			target.remove();
		}
		return result;
	}, query, selector);

	//-------------------------------------------
	// Check the heights
	const hasDefaultHeight = style => heights[style].results >= 310;
	const hasHeight = pixels => {
		const { element, results } = heights["height: "+pixels+"px"];
		return element === pixels && Math.abs(results - pixels) < 20;
	};
	const isOk = hasDefaultHeight("")
			&& hasDefaultHeight("min-height: 100px")
			&& hasHeight(500)
			&& hasHeight(200);
	checkState("an element with a height defines the height of the results, a minimal height does not", isOk, heights);
}

//#############################################################################################################
// Description of the Content Assist
//#############################################################################################################

/** Executed in the page: position and size of the description, an overlay on the lower half of the page. */
const readHelp = () => {
	const help = document.querySelector("#editor .cfwq-editor-help");
	const box = help.getBoundingClientRect();
	const width = document.documentElement.clientWidth;
	const isVisible = help.offsetHeight > 0;

	// next to the list of suggestions, which can cover the left part
	const isOnTop = y => help.contains(document.elementFromPoint(width - 30, y));

	const list = document.querySelector(".CodeMirror-hints")?.getBoundingClientRect();
	const cursor = document.querySelector("#editor .CodeMirror-cursor").getBoundingClientRect();
	return {
		  isVisible
		// difference to the lower half of the page: left, right, top, bottom
		, box: [box.left, box.right - width, box.top - window.innerHeight/2, box.bottom - window.innerHeight].map(Math.round)
		, isOnTop: isVisible && isOnTop(window.innerHeight/2 + 10) && isOnTop(window.innerHeight - 10)
		, hints: document.querySelectorAll(".CodeMirror-hint").length
		, isQueryVisible: cursor.bottom <= window.innerHeight/2
		, isListOnTop: list !== undefined && document.elementFromPoint(list.left + 10, list.bottom - 10)?.closest(".CodeMirror-hints") !== null
		, editorHeight: Math.round(document.querySelector("#editor").getBoundingClientRect().height)
		, pageHeight: document.documentElement.scrollHeight
	};
};

/** The description covers the lower half, and the suggestions are above it. */
const isHelpOk = ({ isVisible, isOnTop, isListOnTop, box }) => isVisible && isOnTop && isListOnTop && areZero(box);

/** Writes a query and opens the suggestions. Returns the state of the description before and after it. */
async function openHelp(query) {
	await run(text => {
		window.scrollTo(0, 0);
		editor.setQuery(text);
		editor.codeMirror.execCommand("goDocEnd");
		editor.focus();
	}, query);
	const before = await run(readHelp);

	await pressControlSpace();
	await waitFor("the description", () => run(() => document.querySelector("#editor .cfwq-editor-help").offsetHeight > 0));
	return { before, opened: await run(readHelp) };
}

/*****************************************************************************************************
 * The description does not move the page, and is only closed by a click outside.
 *****************************************************************************************************/
async function checkDescription() {
	const viewport = await run(() => ({ width: document.documentElement.clientWidth, height: window.innerHeight }));

	//-------------------------------------------
	// Open the description
	const { before, opened } = await openHelp("| sor");
	const isOk = isHelpOk(opened)
			&& !before.isVisible
			&& opened.editorHeight === before.editorHeight
			&& opened.pageHeight === before.pageHeight;
	checkState("the description covers the lower half and does not move the page", isOk, { before, opened });
	checkState("the description does not cover the line of the cursor", opened.isQueryVisible, opened);
	await takePicture("description");

	//-------------------------------------------
	// Open it with the field for the data above the editor
	await run(() => document.getElementById("example-tab-your-data").click());
	const belowData = (await openHelp("| sor")).opened;
	checkState("the description does not cover the query below the own data", isHelpOk(belowData) && belowData.isQueryVisible, belowData);
	await takePicture("description-your-data");
	await pressEscape();
	await run(() => document.getElementById("example-tab-display").click());

	//-------------------------------------------
	// Click on the description
	await openHelp("| sor");
	await clickAt(viewport.width - 60, viewport.height - 60);
	await wait(200);
	const clicked = await run(readHelp);
	checkState("a click on the description closes neither it nor the suggestions", isHelpOk(clicked) && clicked.hints === opened.hints, clicked);

	//-------------------------------------------
	// Click outside
	await clickAt(viewport.width - 5, 5);
	await wait(200);
	const closed = await run(readHelp);
	checkState("a click outside closes the description", !closed.isVisible && closed.hints === 0, closed);
}

/*****************************************************************************************************
 * The description is closed when the user continues with something else.
 *****************************************************************************************************/
async function checkDescriptionCloses() {
	//-------------------------------------------
	// Click into the query
	await openHelp("| source random records=5 | sor");
	const { x, y } = await run(() => {
		const box = document.querySelector("#editor .CodeMirror-line").getBoundingClientRect();
		return { x: box.left + 40, y: box.top + 8 };
	});
	await clickAt(x, y);
	await wait(200);
	check("a click into the query closes the description", !(await run(readHelp)).isVisible);

	//-------------------------------------------
	// Execute the query
	await openHelp("| source random records=5 ");
	await pressControlEnter();
	await waitFor("the result", () => run(() => {
		const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
		return !isBusy && document.querySelectorAll("#editor tbody tr").length === 5;
	}));
	check("the description does not cover the results of an executed query", !(await run(readHelp)).isVisible);

	//-------------------------------------------
	// Open the manual
	for(const isFullscreen of [false, true]) {
		await toggleFullscreen(isFullscreen);
		await openHelp("| sor");
		await click("#editor .cfwq-editor-help button", "Manual: sort");
		await wait(300);

		const manual = await run(() => {
			const content = document.querySelector(".cfwq-modal .cfwq-manual-page");
			const box = content.getBoundingClientRect();
			return {
				  help: document.querySelector("#editor .cfwq-editor-help").offsetHeight
				, hints: document.querySelectorAll(".CodeMirror-hint").length
				, title: content.querySelector("h1").textContent
				, isOnTop: content.contains(document.elementFromPoint(box.left + 50, window.innerHeight * 0.75))
			};
		});
		const isOk = manual.help === 0
				&& manual.hints === 0
				&& manual.isOnTop
				&& manual.title.includes("sort");
		checkState("the manual replaces the description"+(isFullscreen ? " in fullscreen" : ""), isOk, manual);
		await takePicture("description-manual"+(isFullscreen ? "-fullscreen" : ""));
		await pressEscape();
	}
	await toggleFullscreen(false);
}

/*****************************************************************************************************
 * On a phone, the suggestions can cover the description.
 *****************************************************************************************************/
async function checkDescriptionOnPhone() {
	await showAsPhone();
	const { opened } = await openHelp("| source json ");
	checkState("the description on a phone", opened.isVisible && areZero(opened.box), opened);
	await takePicture("description-phone");
	await pressEscape();
	await resetScreen();
}

//#############################################################################################################
// Fullscreen
//#############################################################################################################

/** Executed in the page: sizes of the editor and of the results. */
const readFullscreen = () => {
	const getBox = selector => document.querySelector("#editor "+selector).getBoundingClientRect();
	const field = getBox(".cfwq-editor-field");
	const text = getBox(".CodeMirror-sizer");
	const results = getBox(".cfwq-editor-results");
	const cursor = getBox(".CodeMirror-cursor");

	const element = document.querySelector("#editor .cfwq-editor-results");
	const distanceToBottom = window.innerHeight - results.bottom;
	return {
		  percent: Math.round(field.height / window.innerHeight * 1000) / 10
		, unused: Math.round(field.height - text.height)
		, resultHeight: Math.round(results.height)
		, isResultOnTop: element.contains(document.elementFromPoint(results.left + results.width/2, results.top + 20))
		, isInside: results.top >= field.bottom && distanceToBottom >= 0 && distanceToBottom < 20 && results.right <= window.innerWidth
		, canScroll: element.scrollHeight > element.clientHeight
		, isCursorVisible: cursor.top >= field.top && cursor.bottom <= field.bottom
	};
};

/** The results are completely visible, and the cursor is in the visible part of the query. */
const isFullscreenOk = ({ resultHeight, isResultOnTop, isInside, isCursorVisible }) =>
	resultHeight >= 80 && isResultOnTop && isInside && isCursorVisible;

/** Writes a query with a number of lines, and sets the cursor to the end. */
const setLines = count => run(lines => {
	editor.setQuery("| source random records=100"+"\n# comment".repeat(lines - 1));
	editor.codeMirror.execCommand("goDocEnd");
}, count);

/*****************************************************************************************************
 * In fullscreen, the editor uses up to 66% of the height. The results use the rest.
 *****************************************************************************************************/
async function checkFullscreen() {
	//-------------------------------------------
	// Short query
	await run(() => {
		editor.setQuery("| source random records=100");
		editor.toggleFullscreen();
	});
	await run(async () => { await editor.execute(); });
	await wait(200);
	const short = await run(readFullscreen);
	checkState("fullscreen with a short query: the results use the rest"
		, isFullscreenOk(short) && short.percent < 10 && short.canScroll, short);
	await takePicture("fullscreen-short");

	//-------------------------------------------
	// Medium query
	await setLines(15);
	await wait(200);
	const medium = await run(readFullscreen);
	const isAsHighAsQuery = medium.percent > 20 && medium.percent < 50 && Math.abs(medium.unused) < 25;
	checkState("fullscreen: the editor is as high as the query", isFullscreenOk(medium) && isAsHighAsQuery, medium);
	await takePicture("fullscreen-medium");

	//-------------------------------------------
	// Long query
	await setLines(100);
	await wait(200);
	const long = await run(readFullscreen);
	checkState("fullscreen: the editor uses at most 66%", isFullscreenOk(long) && Math.abs(long.percent - 66) < 0.5, long);
	await takePicture("fullscreen-long");

	//-------------------------------------------
	// Open the description
	// not the whole name, there are no suggestions for a complete command
	await run(() => editor.codeMirror.replaceSelection("\n| sor"));
	await wait(200);
	await pressControlSpace();
	await wait(400);
	const withHelp = { ...await run(readFullscreen), ...await run(readHelp) };
	const isSameSize = withHelp.percent === long.percent && withHelp.resultHeight === long.resultHeight;
	checkState("fullscreen: the description covers the lower half, the sizes stay the same", isHelpOk(withHelp) && isSameSize, withHelp);
	await takePicture("fullscreen-help");

	//-------------------------------------------
	// Close the description
	await pressEscape();
	const escaped = { ...await run(readFullscreen), ...await run(readHelp) };
	const isStillFullscreen = isFullscreenOk(escaped) && await run(() => editor.isFullscreen());
	checkState("fullscreen: Escape closes the description, not the fullscreen"
		, !escaped.isVisible && escaped.hints === 0 && isStillFullscreen, escaped);

	//-------------------------------------------
	// Small screen
	await setScreen(740, 360);
	await toggleFullscreen(true);
	await setLines(100);
	await wait(300);
	const small = await run(readFullscreen);
	checkState("fullscreen on a small screen", isFullscreenOk(small), small);
	await takePicture("fullscreen-small");
	await resetScreen();

	//-------------------------------------------
	// Leave the fullscreen
	await toggleFullscreen(false);
	await run(() => editor.setQuery("| source empty"));
	const height = await run(readEditorHeight);
	check("the editor has its normal height after fullscreen", height === 130, height+" pixels");
}

//#############################################################################################################
// Messages
//#############################################################################################################

/** Executed in the page: number of messages, and the position of their buttons. */
const readMessages = () => {
	const messages = [...document.querySelectorAll("#editor .cfwq-message")];
	const isButtonInside = message => {
		const box = message.getBoundingClientRect();
		const button = message.querySelector(".cfwq-message-remove").getBoundingClientRect();
		const distanceToRight = box.right - button.right;
		return button.width >= 24
			&& button.top >= box.top
			&& button.bottom <= box.bottom
			&& distanceToRight >= 0
			&& distanceToRight < 10;
	};
	return {
		  count: messages.length
		, areButtonsInside: messages.every(isButtonInside)
		, links: document.querySelectorAll("#editor .cfwq-remove-all").length
		, rows: document.querySelectorAll("#editor tbody tr").length
	};
};

/*****************************************************************************************************
 * Removes messages with the mouse. The table below them stays.
 *****************************************************************************************************/
async function checkMessages() {
	//-------------------------------------------
	// Create the messages
	const longText = "Text ".repeat(200);
	await executeQuery("| source random records=3 | keep VALUE"
			+" | message [true, 'INFO', '"+longText+"'] [true, 'ERROR', 'Short']"
			+" | message [true, 'ERROR', 'Short']");
	const shown = await run(readMessages);
	await takePicture("messages");

	//-------------------------------------------
	// Remove one message
	await click("#editor .cfwq-message-remove");
	const oneRemoved = await run(readMessages);
	const isOk = shown.count >= 2
			&& shown.areButtonsInside
			&& shown.links === 1
			&& oneRemoved.count === shown.count - 1
			&& oneRemoved.links === 1
			&& oneRemoved.rows === 3;
	checkState("the 'x' removes one message", isOk, { shown, oneRemoved });

	//-------------------------------------------
	// Remove all messages
	await click("#editor button", "Remove All");
	const allRemoved = await run(readMessages);
	checkState("'Remove All' removes all messages and itself"
		, allRemoved.count === 0 && allRemoved.links === 0 && allRemoved.rows === 3, allRemoved);
}

//#############################################################################################################
// Time Frame Picker
//#############################################################################################################

/** Executed in the page: is true if the results contain a duration in minutes. */
const hasDuration = minutes => {
	const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
	const cells = [...document.querySelectorAll("#editor .cfwq-editor-results tbody td")];
	return !isBusy && cells.some(cell => Number(cell.textContent) === minutes);
};

/*****************************************************************************************************
 * Chooses time frames with the mouse. Every choice executes the query again.
 *****************************************************************************************************/
async function checkTimeframePicker() {
	//-------------------------------------------
	// Default time frame
	await run(() => {
		window.scrollTo(0, 0);
		editor.setQuery("| source empty | set MINUTES = round((latest() - earliest()) / 60000)");
		editor.execute();
	});
	await waitFor("the last hour", () => run(hasDuration, 60));
	check("the editor uses the last hour by default", true);

	//-------------------------------------------
	// Preset
	await click("#editor .cfwq-timeframe-toggle");
	await takePicture("timeframe-presets");
	await click("#editor .cfwq-timeframe-preset", "Last 6 hours");
	await waitFor("the last 6 hours", () => run(hasDuration, 360));
	check("a preset executes the query with the new time frame", true);

	//-------------------------------------------
	// Relative time, only for the picture
	await click("#editor .cfwq-timeframe-toggle");
	await click("#editor .cfwq-timeframe-title", "Relative Time");
	await takePicture("timeframe-relative");

	//-------------------------------------------
	// Custom time
	await click("#editor .cfwq-timeframe-title", "Custom Time");
	await run(() => {
		const findInputs = type => document.querySelectorAll("#editor .cfwq-timeframe input[type="+type+"]");
		findInputs("date").forEach(input => { input.value = "2026-03-05"; });
		const [earliest, latest] = findInputs("time");
		earliest.value = "08:00";
		latest.value = "09:30";
	});
	await takePicture("timeframe-custom");
	await click("#editor .cfwq-timeframe-content .cfwq-btn", "Confirm");
	await waitFor("the custom time", () => run(hasDuration, 90));
	check("a custom time executes the query with the new time frame", true);

	await run(() => editor.setOptions({ timeframe: { offset: "1-h" } }));
}

//#############################################################################################################
// Manual in a Window
//#############################################################################################################

/** Executed in the page: sizes of the window with the manual. */
const readManualWindow = () => {
	const modal = document.querySelector(".cfwq-modal");
	const body = modal.querySelector(".cfwq-modal-body");
	const list = modal.querySelector("nav");
	const page = modal.querySelector(".cfwq-manual-content");

	const box = modal.getBoundingClientRect();
	const listBox = list.getBoundingClientRect();
	const current = list.querySelector("[aria-current]").getBoundingClientRect();
	return {
		  title: modal.querySelector("h1").textContent
		, hasAllPages: list.querySelectorAll("button").length === CFWQuery.CFWQueryManual.getPages().length
		, isInside: box.bottom <= window.innerHeight && box.right <= window.innerWidth
		// only the list and the page have a scrollbar
		, hasOneScrollbar: body.scrollHeight <= body.clientHeight + 1 && list.scrollHeight > list.clientHeight
		, isCurrentVisible: current.top >= listBox.top - 1 && current.bottom <= listBox.bottom + 1
		, pageHeight: page.clientHeight
		, isTooWide: body.scrollWidth > body.clientWidth + 1
	};
};

const isManualWindowOk = state => state.hasAllPages
		&& state.isInside
		&& state.hasOneScrollbar
		&& state.isCurrentVisible
		&& state.pageHeight > 200
		&& !state.isTooWide;

/*****************************************************************************************************
 * Opens the manual with the button of the editor, and for one function.
 *****************************************************************************************************/
async function checkManualWindow() {
	//-------------------------------------------
	// Open it with the button
	await click("#editor .cfwq-editor-menu .cfwq-btn", "Manual");
	const manual = await run(readManualWindow);
	checkState("the button 'Manual' opens the whole manual in a window", isManualWindowOk(manual), manual);
	await takePicture("manual-window");

	//-------------------------------------------
	// Choose another page
	await click(".cfwq-modal nav button", "crates");
	const command = await run(readManualWindow);
	checkState("another page can be chosen in the window", command.title === "Command: crates" && isManualWindowOk(command), command);
	await pressEscape();

	//-------------------------------------------
	// Open a page that is far down in the list
	await run(() => editor.openManual("FUNCTION", "round"));
	const func = await run(readManualWindow);
	checkState("the list is scrolled to the page", func.title === "Function: round()" && isManualWindowOk(func), func);
	await pressEscape();
	check("the window is closed with Escape", await run(() => document.querySelector(".cfwq-modal") === null));
}

//#############################################################################################################
// History
//#############################################################################################################

const HISTORY_QUERY = "| source random records=7\n| keep FIRSTNAME, VALUE\n| sort VALUE";

/** Executed in the page: content of the history, and the position of its first row. */
const readHistory = () => {
	const modal = document.querySelector(".cfwq-modal");
	const body = modal.querySelector(".cfwq-modal-body");
	const box = modal.getBoundingClientRect();
	const warning = modal.querySelector(".cfwq-message-warning").getBoundingClientRect();
	const table = modal.querySelector(".cfwq-dataviewer").getBoundingClientRect();

	const row = modal.querySelector("tbody tr");
	const [time, query, buttons] = row.cells;
	const [execute, edit] = [...row.querySelectorAll("button")].map(button => button.getBoundingClientRect());
	return {
		  query: query.textContent
		, rows: modal.querySelectorAll("tbody tr").length
		, isInside: box.left >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight
		, isOnTop: modal.contains(document.elementFromPoint(box.left + 30, box.top + 80))
		, isWarningAbove: warning.height > 0 && warning.right <= box.right && warning.bottom <= table.top
		, areButtonsInRow: Math.abs(execute.top - edit.top) <= 1 && execute.right < edit.left && edit.right <= box.right
		, areButtonsLast: buttons.contains(row.querySelector("button")) && row.cells.length === 4 && query.getBoundingClientRect().right <= execute.left
		, isTimeOnOneLine: window.innerWidth < 700 || time.firstElementChild.offsetHeight < 30
		, isTooWide: body.scrollWidth > body.clientWidth + 1
	};
};

const isHistoryOk = state => state.query === HISTORY_QUERY
		&& state.rows > 3
		&& state.isInside
		&& state.isOnTop
		&& state.isWarningAbove
		&& state.areButtonsInRow
		&& state.areButtonsLast
		&& state.isTimeOnOneLine
		&& !state.isTooWide;

/** Executed in the page: the results of a query of the history, an overlay on the lower half of the page. */
const readHistoryResults = () => {
	const overlay = document.querySelector(".cfwq-lower-half");
	if(overlay === null) { return { isVisible: false }; }

	const box = overlay.getBoundingClientRect();
	const width = document.documentElement.clientWidth;
	const isOnTop = y => overlay.contains(document.elementFromPoint(box.left + box.width/2, y));
	return {
		  isVisible: true
		// difference to the lower half of the page: left, right, top, bottom
		, box: [box.left, box.right - width, box.top - window.innerHeight/2, box.bottom - window.innerHeight].map(Math.round)
		, isOnTop: isOnTop(box.top + 10) && isOnTop(box.bottom - 10)
		, rows: overlay.querySelectorAll("tbody tr").length
		, charts: [...overlay.querySelectorAll("canvas")].map(window.countColored)
		, windows: document.querySelectorAll(".cfwq-modal").length
	};
};

const isHistoryResultsOk = state => state.isVisible
		&& state.isOnTop
		&& state.windows === 1
		&& areZero(state.box);

const openHistory = () => click("#editor .cfwq-editor-menu .cfwq-btn", "History");
const waitForHistoryRows = what => waitFor(what, async () => (await run(readHistoryResults)).rows === 7);

/** Is true if the results have been closed, but the history is still open. */
async function isOnlyHistoryOpen() {
	const results = await run(readHistoryResults);
	return !results.isVisible && isHistoryOk(await run(readHistory));
}

/*****************************************************************************************************
 * The history is still there after the page has been loaded again. The results of its queries are
 * shown above it.
 *****************************************************************************************************/
async function checkHistory() {
	//-------------------------------------------
	// Execute a query and load the page again
	await executeQuery(HISTORY_QUERY);
	await openExamplePage();
	const initialQuery = await run(() => editor.getQuery());
	await openHistory();
	const history = await run(readHistory);
	checkState("the history contains the queries after the page was loaded again", isHistoryOk(history), history);
	await takePicture("history");

	//-------------------------------------------
	// Execute a query of the history
	await click(".cfwq-modal td button", "Execute");
	await waitForHistoryRows("the query of the history");
	const results = await run(readHistoryResults);
	const isQueryUnchanged = await run(() => editor.getQuery()) === initialQuery;
	checkState("'Execute' shows the results above the lower half, the history stays open", isHistoryResultsOk(results) && isQueryUnchanged, results);
	await takePicture("history-results");

	//-------------------------------------------
	// Close the results with a click
	await click(".cfwq-modal h3", "Query History");
	check("a click outside closes the results, not the history", await isOnlyHistoryOpen());

	//-------------------------------------------
	// Close the results with Escape
	await click(".cfwq-modal td button", "Execute");
	await waitForHistoryRows("the results again");
	await pressEscape();
	check("Escape closes the results, not the history", await isOnlyHistoryOpen());
	await pressEscape();
	check("Escape closes the history afterwards", await run(() => document.querySelector(".cfwq-modal") === null));
}

/*****************************************************************************************************
 * The history in fullscreen: shows a chart, and copies a query to the editor.
 *****************************************************************************************************/
async function checkHistoryInFullscreen() {
	/** Executes a query, and removes it from the editor afterwards. */
	const addToHistory = async query => {
		await executeQuery(query);
		await run(() => editor.setQuery(""));
	};

	//-------------------------------------------
	// Show a chart
	await addToHistory(CHART_QUERY+"type=area");
	await toggleFullscreen(true);
	await openHistory();
	await click(".cfwq-modal td button", "Execute");
	await waitFor("the chart of the history", async () => (await run(readHistoryResults)).charts?.[0] > MIN_COLORED);
	const chart = await run(readHistoryResults);
	checkState("a chart of the history is drawn, also in fullscreen", isHistoryResultsOk(chart), chart);
	await takePicture("history-results-chart");

	//-------------------------------------------
	// Close the results and the history
	await pressEscape();
	await pressEscape();
	const isStillFullscreen = await run(() => editor.isFullscreen() && document.querySelector(".cfwq-modal") === null);
	check("Escape does not leave the fullscreen", isStillFullscreen);

	//-------------------------------------------
	// Open the history again
	await addToHistory(HISTORY_QUERY);
	await toggleFullscreen(true);
	await openHistory();
	const history = await run(readHistory);
	checkState("the history can be opened in fullscreen", isHistoryOk(history), history);

	//-------------------------------------------
	// Copy a query to the editor
	await click(".cfwq-modal td button", "Edit");
	const isEditing = await run(() => {
		const isClosed = document.querySelector(".cfwq-modal") === null;
		return isClosed && editor.codeMirror.hasFocus() && editor.isFullscreen();
	});
	const query = await run(() => editor.getQuery());
	check("'Edit' copies a query of the history to the editor", isEditing && query === HISTORY_QUERY);
	await toggleFullscreen(false);
}

/*****************************************************************************************************
 * The history and the results of its queries on a phone.
 *****************************************************************************************************/
async function checkHistoryOnPhone() {
	//-------------------------------------------
	// History
	await showAsPhone();
	await run(() => editor.openHistory());
	const history = await run(readHistory);
	checkState("the history on a phone", isHistoryOk(history), history);
	await takePicture("history-phone");

	//-------------------------------------------
	// Results
	await click(".cfwq-modal td button", "Execute");
	await waitForHistoryRows("the results on the phone");
	const results = await run(readHistoryResults);
	checkState("the results of the history on a phone", isHistoryResultsOk(results), results);
	await takePicture("history-results-phone");
	await pressEscape();
	await pressEscape();
	await resetScreen();
}

//#############################################################################################################
// Other Tabs of the Page
//#############################################################################################################

/*****************************************************************************************************
 * The tab "Use in Your Code": executes all examples of the API.
 *****************************************************************************************************/
async function checkAPI() {
	await openTab("api");
	const count = await run(() => {
		const buttons = [...document.querySelectorAll("#api-page .run")];
		buttons.forEach(button => button.click());
		return buttons.length;
	});
	const outputs = await run(() => [...document.querySelectorAll("#api-page .example > div:last-child")]
			.map(element => element.textContent));

	const isOk = count === 3
			&& outputs[0].includes("This is my text")
			&& outputs[1].includes("1068")
			&& outputs[2].includes("Unknown command 'filtr'");
	checkState("examples of the API", isOk, outputs);
	await takePicture("api");
}

/** Opens a page of the tab "Manual". */
const openManualPage = name => run(title => {
	[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === title).click();
}, name);

/*****************************************************************************************************
 * The tab "Manual": all pages, the search and the examples that can be opened in the editor.
 *****************************************************************************************************/
async function checkManualTab() {
	//-------------------------------------------
	// Number of pages
	await openTab("manual");
	const countButtons = await run(() => document.querySelectorAll("#manual nav button").length);
	const countPages = await run(() => CFWQuery.CFWQueryManual.getPages().length);
	check("the manual has "+countButtons+" pages", countButtons === countPages);
	await takePicture("manual");

	//-------------------------------------------
	// Search
	await run(() => {
		const input = document.querySelector("#manual input[aria-label='Search Manual']");
		input.value = "time zone";
		input.focus();
	});
	await pressEnter();
	const search = await run(() => {
		const content = document.querySelector("#manual .cfwq-manual-content");
		return {
			  title: content.querySelector("h1").textContent
			, results: content.querySelectorAll(".cfwq-manual-result a").length
			, isTooWide: content.scrollWidth > content.clientWidth + 1
		};
	});
	const isSearchOk = search.results > 5
			&& search.title.startsWith("Search: "+search.results)
			&& !search.isTooWide;
	checkState("the search of the manual shows results", isSearchOk, search);
	await takePicture("manual-search");

	//-------------------------------------------
	// Pictures of some pages
	await openManualPage("crates");
	await takePicture("manual-command");
	for(const name of ["formatfield", "record"]) {
		await openManualPage(name);
		await run(() => [...document.querySelectorAll("#manual .cfwq-try")].at(-1).scrollIntoView({ block: "center" }));
		await takePicture("manual-"+name);
	}

	//-------------------------------------------
	// Open an example in the editor
	await scrollToTop();
	await openManualPage("crates");
	await run(() => document.querySelector("#manual .cfwq-try").click());
	await waitFor("result of the manual", () => run(() => {
		const isEditorOpen = !document.getElementById("editor-page").hidden;
		const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
		return isEditorOpen && !isBusy && document.querySelector("#editor .cfwq-result") !== null;
	}));
	check("examples of the manual can be opened in the editor", await run(() => editor.getQuery().includes("| crates")));
}

/** Waits until the address of the page has these parameters. They are changed after the page was drawn. */
const waitForSearch = search => waitFor("the address "+search, () => run(expected => window.location.search === expected, search));

/*****************************************************************************************************
 * The address is a link to the page of the manual, as long as the manual is visible.
 *****************************************************************************************************/
async function checkManualLinks() {
	const SORT = "?cfwqueryPage=command|sort";
	const ROUND = "?cfwqueryPage=function|round";

	//-------------------------------------------
	// Open a link
	await openExamplePage(SORT);
	const linked = await run(() => ({
		  title: document.querySelector("#manual .cfwq-manual-content h1").textContent
		, isVisible: document.getElementById("manual").offsetHeight > 200
		, windows: document.querySelectorAll(".cfwq-modal").length
	}));
	checkState("a link opens the page in the tab 'Manual'", linked.title === "Command: sort" && linked.isVisible && linked.windows === 0, linked);
	await takePicture("manual-link");

	//-------------------------------------------
	// Other pages and tabs
	await openManualPage("round()");
	await waitForSearch(ROUND);
	await openTab("editor");
	await waitForSearch("");
	check("the editor is shown correctly after a link was opened", await run(readEditorHeight) >= 130);
	await openTab("manual");
	await waitForSearch(ROUND);
	check("the address changes with the page and with the tab", true);

	//-------------------------------------------
	// Window
	await openTab("editor");
	await waitForSearch("");
	await run(() => editor.openManual("COMMAND", "sort"));
	await waitForSearch(SORT);
	await pressEscape();
	await waitForSearch("");
	check("the address changes with the window of the manual", true);

	//-------------------------------------------
	// Styles of the website, and removing the element
	await openTab("manual");
	await waitForSearch(ROUND);
	await run(() => { document.getElementById("manual").style.display = "none"; });
	await waitForSearch("");
	await run(() => { document.getElementById("manual").style.display = ""; });
	await waitForSearch(ROUND);
	await run(() => document.getElementById("manual").remove());
	await waitForSearch("");
	check("the address changes when the manual is hidden or removed", true);
}

/*****************************************************************************************************
 * The button that copies a link to the query, and the page that is opened with this link.
 *****************************************************************************************************/
async function checkQueryLinks() {
	const QUERY = "# 100% & more\n| source random records=6\n| set TEXT = \"a+b äöü\"";
	await openExamplePage();

	//-------------------------------------------
	// Icons
	for(const isFullscreen of [false, true]) {
		await toggleFullscreen(isFullscreen);
		const icons = await run(() => [...document.querySelectorAll("#editor .cfwq-btn-icon")].map(button => {
			const { width, height } = button.getBoundingClientRect();
			const { maskImage } = getComputedStyle(button, "::before");
			return { name: button.title, width, height, hasIcon: maskImage.startsWith("url(") };
		}));
		const isOk = icons.length === 4 && icons.every(({ width, height, hasIcon }) => hasIcon && width < 40 && height > 20 && height < 32);
		checkState("the buttons have small icons"+(isFullscreen ? " in fullscreen" : ""), isOk, icons);
		await takePicture("icons"+(isFullscreen ? "-fullscreen" : ""));
	}
	await toggleFullscreen(false);

	//-------------------------------------------
	// Copy Link
	await run(query => {
		window.copiedTexts = [];
		const clipboard = navigator.clipboard;
		const writeText = clipboard.writeText.bind(clipboard);
		clipboard.writeText = async text => { await writeText(text); window.copiedTexts.push(text); };
		editor.setQuery(query);
	}, QUERY);
	await click("#editor .cfwq-editor-menu .cfwq-btn", "Copy Link");
	const popup = await waitFor("the popup", () => run(() => {
		const element = document.querySelector(".cfwq-info");
		if(element === null) { return null; }
		const { top, left, right, height } = element.getBoundingClientRect();
		return { text: element.textContent, isVisible: top >= 0 && left >= 0 && right <= window.innerWidth && height > 20 };
	}));
	checkState("the popup is shown", popup.text === "Link Copied to Clipboard" && popup.isVisible, popup);
	await takePicture("link-copied");
	const [link] = await run(() => window.copiedTexts);
	const address = await run(() => window.location.href);
	checkState("the link was written to the clipboard", link?.startsWith(address+"?cfwquery="), { link, address });
	await waitFor("the popup disappears", () => run(() => document.querySelector(".cfwq-info") === null));

	//-------------------------------------------
	// Open Link
	await openExamplePage(new URL(link).search);
	const linked = await run(() => ({ query: editor.getQuery(), results: document.querySelectorAll("#editor .cfwq-results").length }));
	checkState("the link opens the query, without executing it", linked.query === QUERY && linked.results === 0, linked);
	await takePicture("link-opened");
	await click("#editor .cfwq-editor-menu .cfwq-btn", "Execute");
	await waitFor("the result of the linked query", () => run(() => document.querySelectorAll("#editor tbody tr").length === 6));
}

/*****************************************************************************************************
 * index-noManual.html does not load the manual, the pages are opened on the website of the project.
 *****************************************************************************************************/
async function checkPageWithoutManual() {
	await openExamplePage("", "index-noManual.html");
	await run(() => {
		window.openedAddresses = [];
		window.open = address => { window.openedAddresses.push(address); return null; };
	});
	await click("#manual-buttons button", "First Page");
	await click("#manual-buttons button", "Command: sort");
	await click("#editor .cfwq-editor-menu .cfwq-btn", "Manual");
	const opened = await run(() => window.openedAddresses);

	const WEBSITE = "https://xresch.github.io/CFWQL-JS/";
	const isOk = opened.join() === [WEBSITE, WEBSITE+"?cfwqueryPage=command|sort", WEBSITE].join();
	checkState("index-noManual.html opens the pages on the website", isOk, opened);
	await takePicture("no-manual");
}

/*****************************************************************************************************
 * index-bundle.html only loads the minified bundle, and shows a chart and the manual with it.
 *****************************************************************************************************/
async function checkPageWithBundle() {
	loaded.length = 0;
	// openExamplePage() waits for an address without parameters, but the visible manual adds the current page
	await send("Page.navigate", { url: pathToFileURL(path.join(root, "index-bundle.html")).href });
	await waitFor("chart of index-bundle.html", () => run(() => document.title === "CFWQuery - Everything in One File"
			&& document.querySelector("#editor canvas") !== null));
	await addCountColored();
	await wait(500);
	const state = await run(() => ({
		  coloredPixels: window.countColored(document.querySelector("#editor canvas"))
		, messages: [...document.querySelectorAll("#editor .cfwq-message")].map(element => element.textContent)
		, hasAllPages: document.querySelectorAll("#manual nav button").length === CFWQuery.CFWQueryManual.getPages().length
	}));
	state.files = loaded.map(({ url }) => url.split("/").pop()).filter(name => name.includes(".js") || name.includes(".css"));

	const isOk = state.coloredPixels > MIN_COLORED
			&& state.messages.length === 0
			&& state.hasAllPages
			&& state.files.join() === addVersion("cfwquery-bundle.min.js");
	checkState("index-bundle.html only needs the minified bundle", isOk, state);
	await takePicture("index-bundle");
}

//#############################################################################################################
// Results in the Cells of a Table
//#############################################################################################################

/** Executed in the page: finds cells that do not show their content. The selector is the one of the content. */
const readCells = selector => {
	const cells = [...document.querySelectorAll("#editor .cfwq-nested")];

	const hasColor = element => {
		if(selector === "canvas") { return window.countColored(element) > 100; }
		const summary = element.querySelector(".cfwq-summary[class*=bg-cfw-]");
		const bar = element.querySelector(".cfwq-statusbar > [class*=bg-cfw-]");
		return summary?.offsetHeight > 20 && bar?.offsetHeight >= 10;
	};
	const isDrawn = cell => {
		const element = cell.querySelector(selector);
		if(element === null) { return false; }
		const { width, height } = element.getBoundingClientRect();
		const isVisible = width > 20 && height > 20;
		const isInside = width <= cell.offsetWidth && height <= cell.offsetHeight;
		return isVisible && isInside && hasColor(element);
	};
	return {
		  count: cells.length
		, lists: document.querySelectorAll("#editor td ul").length
		, messages: [...document.querySelectorAll("#editor .cfwq-message")].map(element => element.textContent)
		, sizes: [...new Set(cells.map(cell => cell.offsetWidth+"x"+cell.offsetHeight))]
		, wrong: cells.filter(cell => !isDrawn(cell)).length
	};
};

/*****************************************************************************************************
 * Executes the example of the manual for a command that shows results in the cells of a table.
 *
 * @param selector of the content of a cell
 * @param isValidSize function that checks a size like "200x50"
 * @param hasHeight if false, the height is removed from the query
 *****************************************************************************************************/
async function checkResultsInCells({ command, selector, isValidSize, hasHeight }) {
	//-------------------------------------------
	// Open the example of the manual
	await openTab("manual");
	await openManualPage(command);
	await run(() => document.querySelector("#manual .cfwq-try").click());
	await waitFor("result of "+command, () => run((name, content) => {
		const isLoaded = editor.getQuery().includes("| "+name);
		const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
		return isLoaded && !isBusy && document.querySelector("#editor td "+content) !== null;
	}, command, selector));

	//-------------------------------------------
	// Remove the height
	if(!hasHeight) {
		await run(async () => {
			editor.setQuery(editor.getQuery().replace(/\n\s*height=.*/, ""));
			await editor.execute();
		});
	}
	await wait(1000);

	//-------------------------------------------
	// Check the cells
	const cells = await run(readCells, selector);
	const isOk = cells.count >= 20
			&& cells.lists === 0
			&& cells.wrong === 0
			&& cells.messages.length === 0
			&& cells.sizes.every(isValidSize);
	checkState("the example of "+command+" is drawn in the cells"+(hasHeight ? "" : " without a height"), isOk, cells);
	await run(() => document.querySelector("#editor .cfwq-nested").scrollIntoView({ block: "start" }));
	await takePicture("manual-"+command+(hasHeight ? "" : "-without-height"));
}

/*****************************************************************************************************
 * The examples of the manual for chartfields and displayfields, and the same without a height.
 *****************************************************************************************************/
async function checkNestedResults() {
	const CHART = { command: "chartfields", selector: "canvas" };
	const DISPLAY = { command: "displayfields", selector: ".cfwq-tileandbar" };

	//-------------------------------------------
	// Heights of the examples
	await checkResultsInCells({ ...CHART, hasHeight: true, isValidSize: size => size === "200x50" });
	await checkResultsInCells({ ...DISPLAY, hasHeight: true, isValidSize: size => size.endsWith("x100") });

	//-------------------------------------------
	// Default height
	await checkResultsInCells({ ...CHART, hasHeight: false, isValidSize: size => size === "200x80" });
	await checkResultsInCells({ ...DISPLAY, hasHeight: false, isValidSize: size => size.endsWith("x80") });
}

/*****************************************************************************************************
 * The buttons of the command formatquery are not empty if there is no label.
 *****************************************************************************************************/
async function checkQueryButtons() {
	await executeQuery("| source random records=3 | keep FIRSTNAME"
			+" | formatquery query='| source empty'"
			+" | formatquery field='Empty' label='' query='| source empty'");
	const buttons = await run(() => [...document.querySelectorAll("#editor td button")].map(button => ({
		  text: button.textContent.trim()
		, width: button.offsetWidth
		, height: button.offsetHeight
	})));

	const isButtonOk = ({ text, width, height }) => text === "+" && width >= 16 && height >= 16;
	checkState("the default label of formatquery is '+'", buttons.length === 6 && buttons.every(isButtonOk), buttons);
	await run(() => document.querySelector("#editor td button").scrollIntoView({ block: "center" }));
	await takePicture("formatquery");
	await scrollToTop();
}

//#############################################################################################################
// Dark and Light Mode
//#############################################################################################################

/** Executed in the page: the colors that are really used. Brightness is a number from 0 to 255. */
const readTheme = () => {
	const getStyle = (selector, property) => getComputedStyle(document.querySelector(selector))[property];
	const getBrightness = (selector, property) => {
		const [red, green, blue] = getStyle(selector, property).match(/[\d.]+/g).map(Number);
		return Math.round(0.299*red + 0.587*green + 0.114*blue);
	};

	const isDark = (document.documentElement.dataset.theme === "dark");
	const hasWrongTheme = element => element.classList.contains("cfwq-dark") !== isDark;

	const canvas = document.querySelector("#editor canvas");
	const chart = (canvas === null) ? null : globalThis.Chart.getChart(canvas);
	return {
		  backgrounds: [
			  getBrightness("body", "backgroundColor")
			, getBrightness("#editor-page .panel", "backgroundColor")
		]
		, texts: [
			  getBrightness("body", "color")
			, getBrightness("#editor .cfwq-results", "color")
		]
		, editorColors: [
			  getStyle("#editor .CodeMirror", "backgroundColor")
			, getStyle("#editor .CodeMirror", "color")
			, getStyle("#editor .CodeMirror .cm-keyword", "color")
		].join(" ")
		, wrongElements: [...document.querySelectorAll(".cfwq")].filter(hasWrongTheme).length
		, isChecked: document.getElementById("theme-switch").getAttribute("aria-checked")
		, chartText: chart?.options.scales.x.ticks.color ?? null
		, chartData: JSON.stringify(chart?.data.datasets.map(dataset => dataset.data) ?? null)
	};
};

const isDarkPage = ({ backgrounds, texts, wrongElements, isChecked }) => backgrounds.every(value => value < 60)
		&& texts.every(value => value > 180)
		&& wrongElements === 0
		&& isChecked === "true";

const isLightPage = ({ backgrounds, texts, wrongElements, isChecked }) => backgrounds.every(value => value > 230)
		&& texts.every(value => value < 80)
		&& wrongElements === 0
		&& isChecked === "false";

/** Adds a check that shows the colors if it fails, but not the data of the chart. */
const checkTheme = (description, isOk, theme) => checkState(description, isOk, { ...theme, chartData: undefined });

const clickThemeSwitch = () => run(() => document.getElementById("theme-switch").click());

/*****************************************************************************************************
 * Switches to light and back to dark. Everything changes its colors, and the choice is remembered.
 *****************************************************************************************************/
async function checkThemes() {
	/** Background, text and keywords of the theme "Dark Armament". */
	const EDITOR_COLORS = "rgb(13, 17, 23) rgb(201, 209, 217) rgb(204, 23, 177)";

	//-------------------------------------------
	// Dark by default
	await run(() => {
		document.getElementById("example-tab-charts").click();
		[...document.querySelectorAll("#examples-charts .samples button")].find(button => button.textContent === "Area").click();
	});
	await waitForResult();
	await waitFor("chart", () => run(() => document.querySelector("#editor canvas") !== null));
	const dark = await run(readTheme);
	checkTheme("the page is dark by default", isDarkPage(dark), dark);

	//-------------------------------------------
	// Switch to light
	await clickThemeSwitch();
	await wait(600);
	const light = await run(readTheme);
	checkTheme("the switch changes everything to light", isLightPage(light), light);

	const hasSameData = light.chartData !== "null" && light.chartData === dark.chartData;
	check("a chart is drawn again with the same data and other colors"
		, hasSameData && light.chartText !== dark.chartText
		, dark.chartText+" >> "+light.chartText);
	check("the editor has the colors of 'Dark Armament', on a dark and on a light page"
		, dark.editorColors === EDITOR_COLORS && light.editorColors === EDITOR_COLORS
		, dark.editorColors+" >> "+light.editorColors);

	//-------------------------------------------
	// Take pictures
	await takePicture("light-chart");
	for(const tab of ["api", "manual", "github"]) {
		await openTab(tab);
		await takePicture("light-"+tab);
	}

	//-------------------------------------------
	// Load the page again
	await send("Page.reload");
	await wait(300);
	await waitForResult();
	const reloaded = await run(readTheme);
	checkTheme("the choice is remembered", isLightPage(reloaded), reloaded);
	await takePicture("light-table");

	//-------------------------------------------
	// Switch back to dark
	await clickThemeSwitch();
	const darkAgain = await run(readTheme);
	checkTheme("the switch changes everything back to dark", isDarkPage(darkAgain), darkAgain);
}

//#############################################################################################################
// Phone
//#############################################################################################################

/*****************************************************************************************************
 * All tabs, the time frame picker and the window with the manual fit on a phone.
 *****************************************************************************************************/
async function checkPhone() {
	//-------------------------------------------
	// Tabs
	await showAsPhone();
	for(const tab of ["editor", "api", "manual", "github"]) {
		await openTab(tab);
		await wait(200);
		const width = await run(() => document.documentElement.scrollWidth);
		check("the tab '"+tab+"' fits on a phone", width <= PHONE_WIDTH, width+" pixels");
		await takePicture("phone-"+tab);
	}

	//-------------------------------------------
	// Time frame picker
	await openTab("editor");
	await run(() => document.querySelector("#editor .cfwq-timeframe-toggle").click());
	const picker = await run(() => {
		const { left, right } = document.querySelector("#editor .cfwq-timeframe-dropdown").getBoundingClientRect();
		return { left, right, width: document.documentElement.scrollWidth };
	});
	const isPickerOk = picker.left >= 0
			&& picker.right <= PHONE_WIDTH
			&& picker.width <= PHONE_WIDTH;
	checkState("the time frame picker fits on a phone", isPickerOk, picker);
	await takePicture("phone-timeframe");

	//-------------------------------------------
	// Manual
	await run(() => editor.openManual());
	const manual = await run(readManualWindow);
	checkState("the window with the manual fits on a phone", isManualWindowOk(manual), manual);
	await takePicture("phone-manual-window");
	await resetScreen();
}

//#############################################################################################################
// Pages with One File of the Folder dist
//#############################################################################################################

/** Creates and opens a page that only loads one file of the folder dist. */
async function openPageWithFile(name, file) {
	//-------------------------------------------
	// Create the page
	const page = path.join(output, name+".html");
	// relative to the folder with the pictures
	const address = path.relative(output, path.join(root, "dist", addVersion(file))).replaceAll("\\", "/");
	fs.writeFileSync(page, `<!DOCTYPE html>
<html>
<head>
	<meta charset="utf-8">
	<title>${name}</title>
	<script src="${address}"></script>
</head>
<body><div id="target"></div><div id="manual"></div></body>
</html>
`);

	//-------------------------------------------
	// Open the page
	loaded.length = 0;
	await send("Page.navigate", { url: pathToFileURL(page).href });
	await waitFor("page "+name, () => run(title => document.readyState === "complete" && document.title === title, name));
}

/*****************************************************************************************************
 * cfwquery-bundle.js contains everything: the libraries, the styles and the manual. It does not
 * create global variables for the libraries.
 *****************************************************************************************************/
async function checkBundle() {
	//-------------------------------------------
	// Create an editor and the manual
	await openPageWithFile("bundle", "cfwquery-bundle.js");
	await addCountColored();
	await run(() => {
		const query = "| source random type=series records=120 seriesCount=3 | chart by=ITEM x=TIME y=COUNT height='220px'"
				+" zoom=true pointlabels=true thresholds=[ [0, 50, 'cfw-green', 'Good'] ]";
		window.editor = CFWQuery.createEditor("#target", { query, execute: true });
		CFWQuery.renderManual("#manual");
	});
	await waitFor("chart of the bundle", () => run(() => document.querySelector("#target canvas") !== null));
	await wait(500);

	//-------------------------------------------
	// Read the state of the page
	const state = await run(() => ({
		  coloredPixels: window.countColored(document.querySelector("#target canvas"))
		, messages: [...document.querySelectorAll("#target .cfwq-message")].map(element => element.textContent)
		, hasAllPages: document.querySelectorAll("#manual nav button").length === CFWQuery.CFWQueryManual.getPages().length
		, keyword: getComputedStyle(document.querySelector("#target .cm-keyword")).color
		, globals: ["$", "jQuery", "moment", "Chart", "CodeMirror"].filter(name => window[name] !== undefined)
	}));
	state.editorHeight = await run(readEditorHeight);
	state.files = loaded.map(({ url }) => url).filter(url => !url.endsWith("/bundle.html") && !url.startsWith("data:"));

	//-------------------------------------------
	// Check the state
	const isOk = state.coloredPixels > MIN_COLORED
			&& state.messages.length === 0
			&& state.hasAllPages
			&& state.keyword === "rgb(204, 23, 177)"
			&& state.editorHeight >= 130
			&& state.editorHeight <= 500
			&& state.globals.length === 0
			&& state.files.length === 1;
	checkState("cfwquery-bundle.js works without any other file", isOk, state);
	await takePicture("bundle");
}

/*****************************************************************************************************
 * cfwquery-core.js executes queries without any library. The manual is not part of it, therefore the
 * website is opened.
 *****************************************************************************************************/
async function checkCore() {
	await openPageWithFile("core", "cfwquery-core.js");
	const state = await run(() => {
		const opened = [];
		window.open = address => { opened.push(address); return null; };
		CFWQuery.openManual();
		const { payload } = new CFWQuery("| source random records=7").execute();
		return { records: payload[0].records.length, opened };
	});

	const isOk = state.records === 7 && state.opened.join() === "https://xresch.github.io/CFWQL-JS/";
	checkState("cfwquery-core.js works alone, the manual is the website", isOk, state);
}

//#############################################################################################################
// Execution
//#############################################################################################################

try {
	await checkStart();

	await checkCharts();
	await checkZoom();
	await removeCharts();

	await checkWriting();
	await checkLongQueries();

	await checkLargeTable();
	await checkDefaultHeight();
	await checkHeightOfElement();

	await checkFullscreen();
	await checkDescription();
	await checkMessages();
	await checkDescriptionCloses();
	await checkDescriptionOnPhone();

	await checkTimeframePicker();
	await checkManualWindow();

	await checkHistory();
	await checkHistoryInFullscreen();
	await checkHistoryOnPhone();

	await checkAPI();
	await checkManualTab();
	await checkNestedResults();
	await checkQueryButtons();

	await checkThemes();
	await checkPhone();

	await checkManualLinks();
	await checkQueryLinks();
	await checkPageWithoutManual();
	await checkPageWithBundle();
	await checkBundle();
	await checkCore();

	check("no errors in the console", errors.length === 0, errors.join("\n"));
}catch(e) {
	problems.push(e.message);
	console.log("FAILED  "+e.stack);
}

await browser.close();

console.log("\n"+checks.count+" checks, "+problems.length+" problems. Pictures: .tools/browser");
process.exit(problems.length > 0 ? 1 : 0);
