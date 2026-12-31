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
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { startMockServer } from "../test/support/mockServer.js";
import { createChecks, MIN_COLORED, output, root, startBrowser, wait, waitFor } from "./browser.mjs";

const checks = createChecks();
const { check, problems } = checks;
const { send, run, takePicture, press, addCountColored, openExamplePage, close, errors, loaded } = await startBrowser(90);
const CONTROL = 2;

try {
	//--------------------------------------------------
	// Load
	await openExamplePage();
	// a tab without the field for the data, there is more space for the editor
	await run(() => document.getElementById("example-tab-display").click());

	const { product } =await send("Browser.getVersion");
	console.log(product+"\n");
	check("libraries are loaded from the CDN", loaded.filter(({ url, status }) => url.startsWith("https://cdn.jsdelivr.net/") && status === 200).length === 11, loaded.map(({ url, status }) => status+" "+url).join("\n"));

	// the styles of CodeMirror and CFWQuery work together: the area for the text has at least 130 pixels
	const readEditorHeight = () => document.querySelector(".cfwq-editor-field .CodeMirror").offsetHeight;
	const editorHeight = await run(readEditorHeight);
	check("height of the editor", editorHeight >= 130 && editorHeight <= 500, editorHeight+" pixels");

	//--------------------------------------------------
	// Charts: the tests in the folder test can't check if something is drawn
	const RANDOM = "| source random type=series records=120 seriesCount=3 | chart by=[WAREHOUSE, ITEM] x=TIME y=COUNT height='220px' ";
	const CHARTS = {
		...Object.fromEntries(["line", "steppedline", "area", "steppedarea", "bar", "scatter", "sparkline", "sparkarea", "sparkbar", "pie", "doughnut", "polar"].map(type => [type, RANDOM+"type="+type]))
		, gantt: "| source direct | chart type=gantt by=[TASK] x=START y=END height='220px'"
		, "zoom, date adapter": RANDOM+"zoom=true"
		, annotations: RANDOM+"type=area thresholds=[ [0, 50, 'cfw-green', 'Good'], [50, null, 'cfw-red', 'Bad'] ]"
		, "point labels": RANDOM+"pointlabels=true"
		, stacked: RANDOM+"type=bar stacked=true"
		, multichart: RANDOM+"multichart=true multicharttitle=true multichartcolumns=2 height='150px' showlegend=false"
		// Chart.js draws nothing if there is not enough space for the names around a radar
		, radar: "| source random type=series records=120 seriesCount=5 | chart type=radar by=[ITEM] x=TIME y=COUNT height='400px'"
		, "hidden element": RANDOM+"type=area"
		, "element that is added later": RANDOM+"type=area"
	};
	await run(queries => {
		const gallery = document.createElement("div");
		gallery.id = "gallery";
		gallery.style.cssText = "display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; padding: 10px";
		document.body.prepend(gallery);
		const tasks = [{ TASK: "a", START: 1700000000000, END: 1700000500000 }, { TASK: "b", START: 1700000300000, END: 1700000900000 }];
		for(const [name, query] of Object.entries(queries)) {
			const cell = document.createElement("div");
			const target = document.createElement("div");
			cell.textContent = name;
			gallery.append(cell);
			target.dataset.chart = name;
			if(name === "hidden element") { target.style.display = "none"; }
			if(name !== "element that is added later") { cell.append(target); }
			new CFWQuery(query).data(tasks).execute(target);
			if(name === "hidden element") { setTimeout(() => { target.style.display = ""; }, 200); }
			if(name === "element that is added later") { setTimeout(() => cell.append(target), 200); }
		}
	}, CHARTS);
	await wait(1800);
	const chartErrors = [...errors];
	for(const name of Object.keys(CHARTS)) {
		const state = await run(chart => {
			const target = [...document.querySelectorAll("[data-chart]")].find(element => element.dataset.chart === chart);
			return { pixels: [...target.querySelectorAll("canvas")].map(window.countColored), messages: [...target.querySelectorAll(".cfwq-message")].map(element => element.textContent) };
		}, name);
		check("chart '"+name+"'", state.messages.length === 0 && state.pixels.length >= (name === "multichart" ? 3 : 1) && state.pixels.every(pixels => pixels > (name === "multichart" ? 200 : MIN_COLORED)), JSON.stringify(state));
	}
	check("no errors while drawing the charts", chartErrors.length === 0, chartErrors.join("\n"));

	// zoom with the mouse
	const area = await run(() => {
		const canvas = [...document.querySelectorAll("[data-chart]")].find(element => element.dataset.chart.startsWith("zoom")).querySelector("canvas");
		canvas.scrollIntoView({ block: "center" });
		const { left, top, width } = canvas.getBoundingClientRect();
		// the space for the legend and the labels depends on the random names, only the part with the lines has a tooltip
		const { top: linesTop, bottom: linesBottom } = globalThis.Chart.getChart(canvas).chartArea;
		return { left, width, middle: top+(linesTop+linesBottom)/2 };
	});
	const mouse = (type, x, others = {}) => send("Input.dispatchMouseEvent", { type, x: area.left+area.width*x, y: area.middle, button: "left", clickCount: 1, ...others });
	await mouse("mouseMoved", 0.4, { button: "none" });
	await wait(200);
	const hasTooltip = await run(() => [...document.querySelectorAll("[class*=cfwq-chart-tooltip], [class*=tooltip]")].some(element => element.textContent.length > 5 && element.offsetHeight > 0));
	check("the chart has a tooltip", hasTooltip);
	await mouse("mousePressed", 0.4);
	for(const x of [0.45, 0.55, 0.65, 0.7]) { await mouse("mouseMoved", x, { buttons: 1 }); await wait(30); }
	await mouse("mouseReleased", 0.7);
	await waitFor("button to reset the zoom", () => run(() => document.querySelector("#gallery .cfwq-zoom-reset") !== null));
	check("a chart can be zoomed with the mouse", true);

	const { cssContentSize } = await send("Page.getLayoutMetrics");
	await run(() => window.scrollTo(0, 0));
	const { data: gallery } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 1800), scale: 1 } });
	fs.writeFileSync(path.join(output, "charts.png"), Buffer.from(gallery, "base64"));
	await run(() => document.getElementById("gallery").remove());

	//--------------------------------------------------
	// Write in the editor
	await run(() => { editor.setQuery(""); editor.focus(); });
	await send("Input.insertText", { text: "| source empty | set TYPED = 'from the keyboard'" });
	await press("Enter", "Enter", 13, CONTROL);
	await waitFor("result of Ctrl + Enter", () => run(() => document.querySelector("#editor .cfwq-editor-results").textContent.includes("from the keyboard")));
	check("Ctrl + Enter executes the query", true);
	check("the query is highlighted", await run(() => document.querySelectorAll("#editor .CodeMirror [class*=cm-]").length >= 3));

	await run(() => editor.setQuery(""));
	await run(() => editor.focus());
	await send("Input.insertText", { text: "| sor" });
	await press(" ", "Space", 32, CONTROL);
	await waitFor("suggestions", () => run(() => document.querySelector(".CodeMirror-hints") !== null));
	const hints = await run(() => [...document.querySelectorAll(".CodeMirror-hint")].map(element => element.textContent));
	check("Ctrl + Space shows suggestions", hints.some(hint => hint.includes("sort")), hints.join());
	await takePicture("suggestions");
	await press("Enter", "Enter", 13);
	await waitFor("chosen suggestion", () => run(() => editor.getQuery().includes("sort")));
	check("a suggestion can be chosen", true);
	await press("Escape", "Escape", 27);

	//--------------------------------------------------
	// The page reacts while a query is running
	const server = await startMockServer();
	const LONG_QUERIES = {
		  "a slow web server": "| source web url='"+server.url+"/slow?millis=1500'"
		, "many records": "| source random records=50000 "+Array.from({ length: 24 }, (value, i) => "| set F"+i+"=VALUE*"+i+" ").join("")+"| stats by=FIRSTNAME avg(F23) "
	};
	try {
		for(const [name, query] of Object.entries(LONG_QUERIES)) {
			const running = run(async text => {
				editor.setQuery(text);
				const start = performance.now();
				const state = { longestBreak: 0, frames: 0, angles: [], text: null, rows: 0 };
				let last = start;
				let isRunning = true;
				const onFrame = () => {
					if(!isRunning) { return; }
					state.longestBreak = Math.max(state.longestBreak, performance.now() - last);
					last = performance.now();
					state.frames++;
					const cog = document.querySelector("#editor .cfwq-loader .cfwq-icon-cog");
					if(cog !== null) {
						state.text = cog.closest(".cfwq-loader").textContent;
						state.size = cog.offsetWidth;
						state.angles.push(getComputedStyle(cog).transform);
					}
					requestAnimationFrame(onFrame);
				};
				requestAnimationFrame(onFrame);
				document.querySelector("#editor .cfwq-execute").click();
				while(editor.isExecuting) { await new Promise(resolve => setTimeout(resolve, 10)); }
				isRunning = false;
				return { ...state, angles: new Set(state.angles).size, millis: performance.now() - start, rows: document.querySelectorAll("#editor .cfwq-results tbody tr").length, hasLoader: document.querySelector("#editor .cfwq-loader") !== null };
			}, query);
			await wait(300);
			if(name === "a slow web server") { await takePicture("loading"); }
			const state = await running;
			check("the page reacts: "+name, state.rows > 0 && state.millis > 400 && state.longestBreak < state.millis / 2 && state.frames >= 10, JSON.stringify(state));
			check("the cog spins: "+name, state.text === "Loading ..." && state.size > 15 && state.angles >= 8 && !state.hasLoader, JSON.stringify(state));
		}
	}finally {
		await server.stop();
	}

	//--------------------------------------------------
	// Table with more columns than there is space for
	await run(() => { editor.setQuery("| source random records=100 type=rpgcharacters"); editor.execute(); });
	await waitFor("the large table", () => run(() => document.querySelector("#editor [aria-busy=true]") === null && document.querySelectorAll("#editor thead th").length > 100));
	const large = await run(() => {
		const numbers = [...document.querySelectorAll("#editor tbody .cfwq-format")].filter(element => /^\d+$/.test(element.textContent));
		const wrapper = document.querySelector("#editor .cfwq-table-wrapper");
		return {
			  numbers: numbers.length
			// more than one line of text
			, squashed: numbers.filter(element => element.offsetHeight > 1.8 * parseFloat(getComputedStyle(element).fontSize)).length
			, canScroll: wrapper.scrollWidth > wrapper.clientWidth
			, isTooWide: document.documentElement.scrollWidth > window.innerWidth
		};
	});
	check("numbers of a large table are on one line, and the table can be scrolled", large.numbers > 1000 && large.squashed === 0 && large.canScroll && !large.isTooWide, JSON.stringify(large));
	await run(() => window.scrollTo(0, 0));
	await takePicture("large-table");

	//--------------------------------------------------
	// Default height of the results
	const SERIES = "| source random type=series seriesCount=1\n| set COUNT = random(0, 100, 50)\n| forwardfill \"COUNT\"\n| chart\n\tby= meta(BY)\n\tx=TIME\n\ty=[\"COUNT\"]";
	const STATUSMAP = "| source random records=2000\n| remove _source\n| formatrecord\n\t[(VALUE >= 80), \"cfw-red\"]\n\t[(VALUE >= 40), \"cfw-yellow\"]\n\t[(VALUE >= 0), \"cfw-green\"]\n| sort VALUE reverse=true"
					+"\n| formatfield\n\tVALUE=postfix,\"%\"\n\tVALUE=css,\"font-size\",\"24px\"\n| display\n\tas=statusmap";
	const HEIGHTS = { chart: [SERIES, "canvas"], statusmap: [STATUSMAP+"\n\tmenu=false", ".cfwq-statusmap"], "statusmap with menu": [STATUSMAP, ".cfwq-statusmap"] };
	for(const [name, [query, selector]] of Object.entries(HEIGHTS)) {
		const heights = [];
		// the second result replaces the first one, the third one is shown in fullscreen
		for(const isFullscreen of [false, false, true]) {
			await run(async (text, fullscreen) => { editor.setQuery(text); editor.toggleFullscreen(fullscreen); await editor.execute(); }, query, isFullscreen);
			await wait(300);
			heights.push(await run(content => Math.round(document.querySelector("#editor .cfwq-editor-results "+content)?.getBoundingClientRect().height ?? 0), selector));
			if(!isFullscreen) { await run(() => document.querySelector("#editor .cfwq-editor-results").scrollIntoView({ block: "end" })); }
			await takePicture("height-"+name.replaceAll(" ", "-")+(isFullscreen ? "-fullscreen" : ""));
		}
		await run(() => { editor.toggleFullscreen(false); window.scrollTo(0, 0); });
		check("default height of the results: "+name, heights.every(height => height >= 310 && height <= 600), heights.join());
	}

	// an element of the website
	const targetHeights = await run(async (query, selector) => {
		const heights = {};
		for(const style of ["", "min-height: 100px", "height: 500px", "height: 200px"]) {
			const target = document.createElement("div");
			target.style.cssText = style;
			document.body.prepend(target);
			new CFWQuery(query).execute(target);
			await new Promise(resolve => setTimeout(resolve, 200));
			heights[style] = [target.offsetHeight, Math.round(target.querySelector(selector).getBoundingClientRect().height)];
			target.remove();
		}
		return heights;
	}, ...HEIGHTS.statusmap);
	check("an element with a height defines the height of the results, a minimal height does not", ["", "min-height: 100px"].every(style => targetHeights[style][1] >= 310)
			&& [500, 200].every(height => targetHeights["height: "+height+"px"][0] === height && Math.abs(targetHeights["height: "+height+"px"][1] - height) < 20), JSON.stringify(targetHeights));

	//--------------------------------------------------
	// Description of the content assist: an overlay on the lower half of the page
	/** Is executed in the page. */
	const readHelp = () => {
		const help = document.querySelector("#editor .cfwq-editor-help");
		const box = help.getBoundingClientRect();
		const width = document.documentElement.clientWidth;
		// next to the list of suggestions, which can cover the left part
		const isOnTop = y => help.contains(document.elementFromPoint(width - 30, y));
		const list = document.querySelector(".CodeMirror-hints")?.getBoundingClientRect();
		return {
			  isVisible: help.offsetHeight > 0
			, box: [box.left, box.right - width, box.top - window.innerHeight/2, box.bottom - window.innerHeight].map(Math.round)
			, isOnTop: help.offsetHeight > 0 && isOnTop(window.innerHeight/2 + 10) && isOnTop(window.innerHeight - 10)
			, hints: document.querySelectorAll(".CodeMirror-hint").length
			, isQueryVisible: document.querySelector("#editor .CodeMirror-cursor").getBoundingClientRect().bottom <= window.innerHeight/2
			, isListOnTop: list !== undefined && document.elementFromPoint(list.left + 10, list.bottom - 10)?.closest(".CodeMirror-hints") !== null
			, editorHeight: Math.round(document.querySelector("#editor").getBoundingClientRect().height)
			, pageHeight: document.documentElement.scrollHeight
		};
	};
	const isHelpOk = ({ isVisible, isOnTop, isListOnTop, box }) => isVisible && isOnTop && isListOnTop && box.every(value => Math.abs(value) <= 1);

	//--------------------------------------------------
	// Fullscreen: the editor uses up to 66% of the height, the results use the rest
	/** Is executed in the page. */
	const readFullscreen = () => {
		const getBox = selector => document.querySelector("#editor "+selector).getBoundingClientRect();
		const [field, text, results, cursor] = [".cfwq-editor-field", ".CodeMirror-sizer", ".cfwq-editor-results", ".CodeMirror-cursor"].map(getBox);
		const element = document.querySelector("#editor .cfwq-editor-results");
		return {
			  percent: Math.round(field.height / window.innerHeight * 1000) / 10
			, unused: Math.round(field.height - text.height)
			, resultHeight: Math.round(results.height)
			, isResultOnTop: element.contains(document.elementFromPoint(results.left + results.width/2, results.top + 20))
			, isInside: results.top >= field.bottom && results.bottom <= window.innerHeight && window.innerHeight - results.bottom < 20 && results.right <= window.innerWidth
			, canScroll: element.scrollHeight > element.clientHeight
			, isCursorVisible: cursor.top >= field.top && cursor.bottom <= field.bottom
		};
	};
	const isFullscreenOk = ({ resultHeight, isResultOnTop, isInside, isCursorVisible }) => resultHeight >= 80 && isResultOnTop && isInside && isCursorVisible;
	const setLines = count => run(lines => {
		editor.setQuery("| source random records=100"+"\n# comment".repeat(lines - 1));
		editor.codeMirror.execCommand("goDocEnd");
	}, count);

	await run(() => { editor.setQuery("| source random records=100"); editor.toggleFullscreen(); });
	await run(async () => { await editor.execute(); });
	await wait(200);
	const short = await run(readFullscreen);
	check("fullscreen with a short query: the results use the rest", isFullscreenOk(short) && short.percent < 10 && short.canScroll, JSON.stringify(short));
	await takePicture("fullscreen-short");
	await setLines(15);
	await wait(200);
	const medium = await run(readFullscreen);
	check("fullscreen: the editor is as high as the query", isFullscreenOk(medium) && medium.percent > 20 && medium.percent < 50 && Math.abs(medium.unused) < 25, JSON.stringify(medium));
	await takePicture("fullscreen-medium");
	await setLines(100);
	await wait(200);
	const long = await run(readFullscreen);
	check("fullscreen: the editor uses at most 66%", isFullscreenOk(long) && Math.abs(long.percent - 66) < 0.5, JSON.stringify(long));
	await takePicture("fullscreen-long");
	// not the whole name, there are no suggestions for a complete command
	await run(() => editor.codeMirror.replaceSelection("\n| sor"));
	await wait(200);
	await press(" ", "Space", 32, CONTROL);
	await wait(400);
	const withHelp = { ...await run(readFullscreen), ...await run(readHelp) };
	check("fullscreen: the description covers the lower half, the sizes stay the same", isHelpOk(withHelp) && withHelp.percent === long.percent && withHelp.resultHeight === long.resultHeight, JSON.stringify(withHelp));
	await takePicture("fullscreen-help");
	await press("Escape", "Escape", 27);
	const escaped = { ...await run(readFullscreen), ...await run(readHelp) };
	check("fullscreen: Escape closes the description, not the fullscreen", !escaped.isVisible && escaped.hints === 0 && isFullscreenOk(escaped) && await run(() => editor.isFullscreen()), JSON.stringify(escaped));
	await send("Emulation.setDeviceMetricsOverride", { width: 740, height: 360, deviceScaleFactor: 1, mobile: true });
	await run(() => editor.toggleFullscreen(true));
	await setLines(100);
	await wait(300);
	const small = await run(readFullscreen);
	check("fullscreen on a small screen", isFullscreenOk(small), JSON.stringify(small));
	await takePicture("fullscreen-small");
	await send("Emulation.clearDeviceMetricsOverride");
	await run(() => { editor.toggleFullscreen(false); editor.setQuery("| source empty"); });
	check("the editor has its normal height after fullscreen", await run(readEditorHeight) === 130, await run(readEditorHeight)+" pixels");

	/** Clicks with the mouse on the center of an element. */
	const click =async (selector, text = "") => {
		const { x, y, isOnTop } = await run((elements, content) => {
			const element = [...document.querySelectorAll(elements)].find(candidate => candidate.textContent.includes(content) && candidate.offsetHeight > 0);
			const box = element.getBoundingClientRect();
			const center = { x: box.left+box.width/2, y: box.top+box.height/2 };
			return { ...center, isOnTop: element.contains(document.elementFromPoint(center.x, center.y)) };
		}, selector, text);
		check("'"+(text || selector)+"' can be clicked", isOnTop);
		for(const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); }
	};

	//--------------------------------------------------
	// Description of the content assist, used with the mouse
	const openHelp = async query => {
		await run(text => { window.scrollTo(0, 0); editor.setQuery(text); editor.codeMirror.execCommand("goDocEnd"); editor.focus(); }, query);
		const before = await run(readHelp);
		await press(" ", "Space", 32, CONTROL);
		await waitFor("the description", () => run(() => document.querySelector("#editor .cfwq-editor-help").offsetHeight > 0));
		return { before, opened: await run(readHelp) };
	};
	const clickAt = async (x, y) => {
		for(const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); }
		await wait(200);
	};
	const viewport = await run(() => ({ width: document.documentElement.clientWidth, height: window.innerHeight }));

	const { before, opened } = await openHelp("| sor");
	check("the description covers the lower half and does not move the page", isHelpOk(opened) && !before.isVisible && opened.editorHeight === before.editorHeight && opened.pageHeight === before.pageHeight, JSON.stringify({ before, opened }));
	check("the description does not cover the line of the cursor", opened.isQueryVisible, JSON.stringify(opened));
	await takePicture("description");
	await run(() => document.getElementById("example-tab-your-data").click());
	const belowData = (await openHelp("| sor")).opened;
	check("the description does not cover the query below the own data", isHelpOk(belowData) && belowData.isQueryVisible, JSON.stringify(belowData));
	await takePicture("description-your-data");
	await press("Escape", "Escape", 27);
	await run(() => document.getElementById("example-tab-display").click());
	await openHelp("| sor");
	await clickAt(viewport.width - 60, viewport.height - 60);
	const clicked = await run(readHelp);
	check("a click on the description closes neither it nor the suggestions", isHelpOk(clicked) && clicked.hints === opened.hints, JSON.stringify(clicked));
	await clickAt(viewport.width - 5, 5);
	const closed = await run(readHelp);
	check("a click outside closes the description", !closed.isVisible && closed.hints === 0, JSON.stringify(closed));

	//--------------------------------------------------
	// Messages, removed with the mouse
	await run(() => { editor.setQuery("| source random records=3 | keep VALUE | message [true, 'INFO', '"+"Text ".repeat(200)+"'] [true, 'ERROR', 'Short'] | message [true, 'ERROR', 'Short']"); });
	await run(async () => { await editor.execute(); });
	/** Is executed in the page. */
	const readMessages = () => {
		const messages = [...document.querySelectorAll("#editor .cfwq-message")];
		return {
			  count: messages.length
			, areButtonsInside: messages.every(element => {
				const [box, button] = [element, element.querySelector(".cfwq-message-remove")].map(item => item.getBoundingClientRect());
				return button.width >= 24 && button.top >= box.top && button.bottom <= box.bottom && button.right <= box.right && box.right - button.right < 10;
			})
			, links: document.querySelectorAll("#editor .cfwq-remove-all").length
			, rows: document.querySelectorAll("#editor tbody tr").length
		};
	};
	const shown = await run(readMessages);
	await takePicture("messages");
	await click("#editor .cfwq-message-remove");
	const oneRemoved = await run(readMessages);
	check("the 'x' removes one message", shown.count >= 2 && shown.areButtonsInside && shown.links === 1 && oneRemoved.count === shown.count - 1 && oneRemoved.links === 1 && oneRemoved.rows === 3, JSON.stringify({ shown, oneRemoved }));
	await click("#editor button", "Remove All");
	const allRemoved = await run(readMessages);
	check("'Remove All' removes all messages and itself", allRemoved.count === 0 && allRemoved.links === 0 && allRemoved.rows === 3, JSON.stringify(allRemoved));

	await openHelp("| source random records=5 | sor");
	await clickAt(...await run(() => {
		const box = document.querySelector("#editor .CodeMirror-line").getBoundingClientRect();
		return [box.left + 40, box.top + 8];
	}));
	check("a click into the query closes the description", !(await run(readHelp)).isVisible);

	await openHelp("| source random records=5 ");
	await press("Enter", "Enter", 13, CONTROL);
	await waitFor("the result", () => run(() => document.querySelector("#editor [aria-busy=true]") === null && document.querySelectorAll("#editor tbody tr").length === 5));
	check("the description does not cover the results of an executed query", !(await run(readHelp)).isVisible);

	for(const isFullscreen of [false, true]) {
		await run(value => editor.toggleFullscreen(value), isFullscreen);
		await openHelp("| sor");
		await click("#editor .cfwq-editor-help button", "Manual: sort");
		await wait(300);
		const manual = await run(() => {
			const [help, content] = [document.querySelector("#editor .cfwq-editor-help"), document.querySelector(".cfwq-modal .cfwq-manual-page")];
			const box = content.getBoundingClientRect();
			return { help: help.offsetHeight, hints: document.querySelectorAll(".CodeMirror-hint").length, title: content.querySelector("h1").textContent, isOnTop: content.contains(document.elementFromPoint(box.left + 50, window.innerHeight * 0.75)) };
		});
		check("the manual replaces the description"+(isFullscreen ? " in fullscreen" : ""), manual.help === 0 && manual.hints === 0 && manual.isOnTop && manual.title.includes("sort"), JSON.stringify(manual));
		await takePicture("description-manual"+(isFullscreen ? "-fullscreen" : ""));
		await press("Escape", "Escape", 27);
	}
	await run(() => editor.toggleFullscreen(false));

	await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
	const phone = (await openHelp("| source json ")).opened;
	check("the description on a phone", phone.isVisible && phone.box.every(value => Math.abs(value) <= 1), JSON.stringify(phone));
	await takePicture("description-phone");
	await press("Escape", "Escape", 27);
	await send("Emulation.clearDeviceMetricsOverride");

	//--------------------------------------------------
	// Time frame picker, used with the mouse
	/** Is executed in the page: true if the results contain a duration in minutes. */
	const hasDuration = minutes => document.querySelector("#editor [aria-busy=true]") === null
			&& [...document.querySelectorAll("#editor .cfwq-editor-results tbody td")].some(cell => Number(cell.textContent) === minutes);

	await run(() => { window.scrollTo(0, 0); editor.setQuery("| source empty | set MINUTES = round((latest() - earliest()) / 60000)"); editor.execute(); });
	await waitFor("the last hour", () => run(hasDuration, 60));
	check("the editor uses the last hour by default", true);
	await click("#editor .cfwq-timeframe-toggle");
	await takePicture("timeframe-presets");
	await click("#editor .cfwq-timeframe-preset", "Last 6 hours");
	await waitFor("the last 6 hours", () => run(hasDuration, 360));
	check("a preset executes the query with the new time frame", true);

	await click("#editor .cfwq-timeframe-toggle");
	await click("#editor .cfwq-timeframe-title", "Relative Time");
	await takePicture("timeframe-relative");
	await click("#editor .cfwq-timeframe-title", "Custom Time");
	await run(() => {
		const [date, time] = ["date", "time"].map(type => document.querySelectorAll("#editor .cfwq-timeframe input[type="+type+"]"));
		date.forEach(input => { input.value = "2026-03-05"; });
		time[0].value = "08:00";
		time[1].value = "09:30";
	});
	await takePicture("timeframe-custom");
	await click("#editor .cfwq-timeframe-content .cfwq-btn", "Confirm");
	await waitFor("the custom time", () => run(hasDuration, 90));
	check("a custom time executes the query with the new time frame", true);
	await run(() => editor.setOptions({ timeframe: { offset: "1-h" } }));

	//--------------------------------------------------
	// Manual of the editor
	/** Is executed in the page: sizes of the window with the manual. */
	const readManualWindow = () => {
		const modal = document.querySelector(".cfwq-modal");
		const body = modal.querySelector(".cfwq-modal-body");
		const list = modal.querySelector("nav");
		const current = list.querySelector("[aria-current]").getBoundingClientRect();
		const box = list.getBoundingClientRect();
		const page = modal.querySelector(".cfwq-manual-content");
		return {
			  title: modal.querySelector("h1").textContent
			, hasAllPages: list.querySelectorAll("button").length === CFWQuery.CFWQueryManual.getPages().length
			, isInside: modal.getBoundingClientRect().bottom <= window.innerHeight && modal.getBoundingClientRect().right <= window.innerWidth
			// only the list and the page have a scrollbar
			, hasOneScrollbar: body.scrollHeight <= body.clientHeight + 1 && list.scrollHeight > list.clientHeight
			, isCurrentVisible: current.top >= box.top - 1 && current.bottom <= box.bottom + 1
			, pageHeight: page.clientHeight
			, isTooWide: body.scrollWidth > body.clientWidth + 1
		};
	};
	const isManualWindowOk = ({ hasAllPages, isInside, hasOneScrollbar, isCurrentVisible, pageHeight, isTooWide }) => hasAllPages && isInside && hasOneScrollbar && isCurrentVisible && pageHeight > 200 && !isTooWide;

	await click("#editor .cfwq-editor-menu .cfwq-btn", "Manual");
	const manualWindow = await run(readManualWindow);
	check("the button 'Manual' opens the whole manual in a window", isManualWindowOk(manualWindow), JSON.stringify(manualWindow));
	await takePicture("manual-window");
	await click(".cfwq-modal nav button", "crates");
	const manualPage = await run(readManualWindow);
	check("another page can be chosen in the window", manualPage.title === "Command: crates" && isManualWindowOk(manualPage), JSON.stringify(manualPage));
	await press("Escape", "Escape", 27);
	await run(() => editor.openManual("FUNCTION", "round"));
	const manualFunction = await run(readManualWindow);
	check("the list is scrolled to the page", manualFunction.title === "Function: round()" && isManualWindowOk(manualFunction), JSON.stringify(manualFunction));
	await press("Escape", "Escape", 27);
	check("the window is closed with Escape", await run(() => document.querySelector(".cfwq-modal") === null));

	//--------------------------------------------------
	// History: is still there after the page has been loaded again
	const HISTORY_QUERY = "| source random records=7\n| keep FIRSTNAME, VALUE\n| sort VALUE";
	await run(async query => { editor.setQuery(query); await editor.execute(); }, HISTORY_QUERY);
	await openExamplePage();
	const initialQuery = await run(() => editor.getQuery());
	/** Is executed in the page. */
	const readHistory = () => {
		const modal = document.querySelector(".cfwq-modal");
		const row = modal.querySelector("tbody tr");
		const box = modal.getBoundingClientRect();
		const [execute, edit] = [...row.querySelectorAll("button")].map(button => button.getBoundingClientRect());
		return {
			  query: row.cells[1].textContent
			, rows: modal.querySelectorAll("tbody tr").length
			, isInside: box.left >= 0 && box.right <= window.innerWidth && box.bottom <= window.innerHeight
			, isOnTop: modal.contains(document.elementFromPoint(box.left + 30, box.top + 80))
			, areButtonsInRow: Math.abs(execute.top - edit.top) <= 1 && execute.right < edit.left && edit.right <= box.right
			, areButtonsLast: row.cells[2].contains(row.querySelector("button")) && row.cells.length === 4 && row.cells[1].getBoundingClientRect().right <= execute.left
			, isTimeOnOneLine: window.innerWidth < 700 || row.cells[0].firstElementChild.offsetHeight < 30
			, isTooWide: modal.querySelector(".cfwq-modal-body").scrollWidth > modal.querySelector(".cfwq-modal-body").clientWidth + 1
		};
	};
	const isHistoryOk = state => state.query === HISTORY_QUERY && state.rows > 3 && state.isInside && state.isOnTop && state.areButtonsInRow && state.areButtonsLast && state.isTimeOnOneLine && !state.isTooWide;
	await click("#editor .cfwq-editor-menu .cfwq-btn", "History");
	const history = await run(readHistory);
	check("the history contains the queries after the page was loaded again", isHistoryOk(history), JSON.stringify(history));
	await takePicture("history");
	await click(".cfwq-modal td button", "Execute");
	/** Is executed in the page. */
	const readHistoryResults = () => {
		const overlay = document.querySelector(".cfwq-lower-half");
		if(overlay === null) { return { isVisible: false }; }
		const box = overlay.getBoundingClientRect();
		const isOnTop = y => overlay.contains(document.elementFromPoint(box.left + box.width/2, y));
		return {
			  isVisible: true
			, box: [box.left, box.right - document.documentElement.clientWidth, box.top - window.innerHeight/2, box.bottom - window.innerHeight].map(Math.round)
			, isOnTop: isOnTop(box.top + 10) && isOnTop(box.bottom - 10)
			, rows: overlay.querySelectorAll("tbody tr").length
			, charts: [...overlay.querySelectorAll("canvas")].map(window.countColored)
			, windows: document.querySelectorAll(".cfwq-modal").length
		};
	};
	const isResultsOk = state => state.isVisible && state.isOnTop && state.windows === 1 && state.box.every(value => Math.abs(value) <= 1);
	await waitFor("the query of the history", async () => (await run(readHistoryResults)).rows === 7);
	const historyResults = await run(readHistoryResults);
	check("'Execute' shows the results above the lower half, the history stays open", isResultsOk(historyResults) && await run(() => editor.getQuery()) === initialQuery, JSON.stringify(historyResults));
	await takePicture("history-results");
	await click(".cfwq-modal h3", "Query History");
	check("a click outside closes the results, not the history", !(await run(readHistoryResults)).isVisible && isHistoryOk(await run(readHistory)));
	await click(".cfwq-modal td button", "Execute");
	await waitFor("the results again", async () => (await run(readHistoryResults)).rows === 7);
	await press("Escape", "Escape", 27);
	check("Escape closes the results, not the history", !(await run(readHistoryResults)).isVisible && isHistoryOk(await run(readHistory)));
	await press("Escape", "Escape", 27);
	check("Escape closes the history afterwards", await run(() => document.querySelector(".cfwq-modal") === null));

	// a chart, in fullscreen
	await run(async query => { editor.setQuery(query); await editor.execute(); editor.setQuery(""); }, RANDOM+"type=area");
	await run(() => editor.toggleFullscreen(true));
	await click("#editor .cfwq-editor-menu .cfwq-btn", "History");
	await click(".cfwq-modal td button", "Execute");
	await waitFor("the chart of the history", async () => (await run(readHistoryResults)).charts?.[0] > MIN_COLORED);
	const historyChart = await run(readHistoryResults);
	check("a chart of the history is drawn, also in fullscreen", isResultsOk(historyChart), JSON.stringify(historyChart));
	await takePicture("history-results-chart");
	await press("Escape", "Escape", 27);
	await press("Escape", "Escape", 27);
	check("Escape does not leave the fullscreen", await run(() => editor.isFullscreen() && document.querySelector(".cfwq-modal") === null));
	await run(async query => { editor.setQuery(query); await editor.execute(); editor.setQuery(""); editor.toggleFullscreen(false); }, HISTORY_QUERY);

	await run(() => editor.toggleFullscreen(true));
	await click("#editor .cfwq-editor-menu .cfwq-btn", "History");
	const historyFullscreen = await run(readHistory);
	check("the history can be opened in fullscreen", isHistoryOk(historyFullscreen), JSON.stringify(historyFullscreen));
	await click(".cfwq-modal td button", "Edit");
	check("'Edit' copies a query of the history to the editor", await run(() => document.querySelector(".cfwq-modal") === null && editor.codeMirror.hasFocus() && editor.isFullscreen()) && await run(() => editor.getQuery()) === HISTORY_QUERY);
	await run(() => editor.toggleFullscreen(false));
	await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
	await run(() => editor.openHistory());
	const historyPhone = await run(readHistory);
	check("the history on a phone", isHistoryOk(historyPhone), JSON.stringify(historyPhone));
	await takePicture("history-phone");
	await click(".cfwq-modal td button", "Execute");
	await waitFor("the results on the phone", async () => (await run(readHistoryResults)).rows === 7);
	const phoneResults = await run(readHistoryResults);
	check("the results of the history on a phone", isResultsOk(phoneResults), JSON.stringify(phoneResults));
	await takePicture("history-results-phone");
	await press("Escape", "Escape", 27);
	await press("Escape", "Escape", 27);
	await send("Emulation.clearDeviceMetricsOverride");

	//--------------------------------------------------
	// API
	await run(() => document.getElementById("tab-api").click());
	const count = await run(() => {
		const buttons = [...document.querySelectorAll("#api-page .run")];
		buttons.forEach(button => button.click());
		return buttons.length;
	});
	const outputs = await run(() => [...document.querySelectorAll("#api-page .example > div:last-child")].map(element => element.textContent));
	check("examples of the API", count === 3 && outputs[0].includes("This is my text") && outputs[1].includes("1068") && outputs[2].includes("Unknown command 'filtr'"), JSON.stringify(outputs));
	await takePicture("api");

	//--------------------------------------------------
	// Manual
	await run(() => document.getElementById("tab-manual").click());
	const pages = await run(() => document.querySelectorAll("#manual nav button").length);
	check("the manual has "+pages+" pages", pages === await run(() => CFWQuery.CFWQueryManual.getPages().length));
	await takePicture("manual");
	await run(() => {
		const input = document.querySelector("#manual input[aria-label='Search Manual']");
		input.value = "time zone";
		input.focus();
	});
	await press("Enter", "Enter", 13);
	const search = await run(() => {
		const content = document.querySelector("#manual .cfwq-manual-content");
		return { title: content.querySelector("h1").textContent, results: content.querySelectorAll(".cfwq-manual-result a").length, isTooWide: content.scrollWidth > content.clientWidth + 1 };
	});
	check("the search of the manual shows results", search.results > 5 && search.title.startsWith("Search: "+search.results) && !search.isTooWide, JSON.stringify(search));
	await takePicture("manual-search");
	await run(() => {
		[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === "crates").click();
	});
	await takePicture("manual-command");
	for(const name of ["formatfield", "record"]) {
		await run(title => {
			[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === title).click();
			[...document.querySelectorAll("#manual .cfwq-try")].at(-1).scrollIntoView({ block: "center" });
		}, name);
		await takePicture("manual-"+name);
	}
	await run(() => {
		window.scrollTo(0, 0);
		[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === "crates").click();
	});
	await run(() => document.querySelector("#manual .cfwq-try").click());
	await waitFor("result of the manual", () => run(() => !document.getElementById("editor-page").hidden && document.querySelector("#editor [aria-busy=true]") === null && document.querySelector("#editor .cfwq-result") !== null));
	check("examples of the manual can be opened in the editor", await run(() => editor.getQuery().includes("| crates")));

	// results in the cells of a table: the examples of the manual, and the same without a height
	for(const [name, content, hasHeight] of [["chartfields", "canvas", true], ["displayfields", ".cfwq-tileandbar", true], ["chartfields", "canvas", false], ["displayfields", ".cfwq-tileandbar", false]]) {
		await run(title => {
			document.getElementById("tab-manual").click();
			[...document.querySelectorAll("#manual nav button")].find(button => button.textContent === title).click();
			document.querySelector("#manual .cfwq-try").click();
		}, name);
		await waitFor("result of "+name, () => run((command, selector) => editor.getQuery().includes("| "+command) && document.querySelector("#editor [aria-busy=true]") === null
																			&& document.querySelector("#editor td "+selector) !== null, name, content));
		if(!hasHeight) {
			await run(async () => {
				editor.setQuery(editor.getQuery().replace(/\n\s*height=.*/, ""));
				await editor.execute();
			});
		}
		await wait(1000);
		const cells = await run(selector => {
			const all = [...document.querySelectorAll("#editor .cfwq-nested")];
			return {
				  count: all.length
				, lists: document.querySelectorAll("#editor td ul").length
				, messages: [...document.querySelectorAll("#editor .cfwq-message")].map(element => element.textContent)
				, sizes: [...new Set(all.map(cell => cell.offsetWidth+"x"+cell.offsetHeight))]
				, wrong: all.filter(cell => {
					const element = cell.querySelector(selector);
					if(element === null) { return true; }
					const { width, height } = element.getBoundingClientRect();
					const isVisible = width > 20 && height > 20 && width <= cell.offsetWidth && height <= cell.offsetHeight;
					const isColored = (selector === "canvas") ? window.countColored(element) > 100 : element.querySelector(".cfwq-summary[class*=bg-cfw-]")?.offsetHeight > 20
									&& element.querySelector(".cfwq-statusbar > [class*=bg-cfw-]")?.offsetHeight >= 10;
					return !isVisible || !isColored;
				}).length
			};
		}, content);
		const height = !hasHeight ? 80 : (name === "chartfields") ? 50 : 100;
		const isSizeOk = (name === "chartfields") ? cells.sizes.join() === "200x"+height : cells.sizes.every(size => size.endsWith("x"+height));
		check("the example of "+name+" is drawn in the cells"+(hasHeight ? "" : " without a height"),cells.count >= 20 && cells.lists === 0 && cells.wrong === 0 && cells.messages.length === 0 && isSizeOk, JSON.stringify(cells));
		await run(() => document.querySelector("#editor .cfwq-nested").scrollIntoView({ block: "start" }));
		await takePicture("manual-"+name+(hasHeight ? "" : "-without-height"));
	}

	// the buttons are not empty
	const queryButtons = await run(async () => {
		editor.setQuery("| source random records=3 | keep FIRSTNAME | formatquery query='| source empty' | formatquery field='Empty' label='' query='| source empty'");
		await editor.execute();
		return [...document.querySelectorAll("#editor td button")].map(button => ({ text: button.textContent.trim(), width: button.offsetWidth, height: button.offsetHeight }));
	});
	check("the default label of formatquery is '+'", queryButtons.length === 6 && queryButtons.every(({ text, width, height }) => text === "+" && width >= 16 && height >= 16), JSON.stringify(queryButtons));
	await run(() => document.querySelector("#editor td button").scrollIntoView({ block: "center" }));
	await takePicture("formatquery");
	await run(() => window.scrollTo(0, 0));

	//--------------------------------------------------
	// Dark and light mode
	/** Returns the colors that are really used. Brightness is a number from 0 to 255. Is executed in the page. */
	const readTheme = () => {
		const getBrightness = (selector, property) => {
			const [r, g, b] = getComputedStyle(document.querySelector(selector))[property].match(/[\d.]+/g).map(Number);
			return Math.round(0.299*r + 0.587*g + 0.114*b);
		};
		const canvas = document.querySelector("#editor canvas");
		const chart = (canvas === null) ? null : globalThis.Chart.getChart(canvas);
		const isDark = (document.documentElement.dataset.theme === "dark");
		return {
			  backgrounds: [getBrightness("body", "backgroundColor"), getBrightness("#editor-page .panel", "backgroundColor")]
			, texts: [getBrightness("body", "color"), getBrightness("#editor .cfwq-results", "color")]
			, editorColors: [["", "backgroundColor"], ["", "color"], [" .cm-keyword", "color"]].map(([selector, property]) => getComputedStyle(document.querySelector("#editor .CodeMirror"+selector))[property]).join(" ")
			, wrongElements: [...document.querySelectorAll(".cfwq")].filter(element => element.classList.contains("cfwq-dark") !== isDark).length
			, isChecked: document.getElementById("theme-switch").getAttribute("aria-checked")
			, chartText: chart?.options.scales.x.ticks.color ?? null
			, chartData: JSON.stringify(chart?.data.datasets.map(dataset => dataset.data) ?? null)
		};
	};
	const isDarkPage = ({ backgrounds, texts, wrongElements, isChecked }) => backgrounds.every(value => value < 60) && texts.every(value => value > 180) && wrongElements === 0 && isChecked === "true";
	const isLightPage = ({ backgrounds, texts, wrongElements, isChecked }) => backgrounds.every(value => value > 230) && texts.every(value => value < 80) && wrongElements === 0 && isChecked === "false";
	const describeTheme = theme => JSON.stringify({ ...theme, chartData: undefined });
	const waitForResult = () => waitFor("result", () => run(() => document.readyState === "complete" && document.querySelector("#editor [aria-busy=true]") === null && document.querySelector("#editor .cfwq-result") !== null));

	await run(() => {
		document.getElementById("example-tab-charts").click();
		[...document.querySelectorAll("#examples-charts .samples button")].find(button => button.textContent === "Area").click();
	});
	await waitForResult();
	await waitFor("chart", () => run(() => document.querySelector("#editor canvas") !== null));
	const dark = await run(readTheme);
	check("the page is dark by default", isDarkPage(dark), describeTheme(dark));

	await run(() => document.getElementById("theme-switch").click());
	await wait(600);
	const light = await run(readTheme);
	check("the switch changes everything to light", isLightPage(light), describeTheme(light));
	check("a chart is drawn again with the same data and other colors", light.chartData !== "null" && light.chartData === dark.chartData && light.chartText !== dark.chartText, dark.chartText+" >> "+light.chartText);
	check("the editor has the colors of 'Dark Armament', on a dark and on a light page", [dark, light].every(theme => theme.editorColors === "rgb(13, 17, 23) rgb(201, 209, 217) rgb(204, 23, 177)"), dark.editorColors+" >> "+light.editorColors);
	await takePicture("light-chart");
	for(const tab of ["api", "manual", "github"]) {
		await run(name => document.getElementById("tab-"+name).click(), tab);
		await takePicture("light-"+tab);
	}

	await send("Page.reload");
	await wait(300);
	await waitForResult();
	const reloaded = await run(readTheme);
	check("the choice is remembered", isLightPage(reloaded), describeTheme(reloaded));
	await takePicture("light-table");

	await run(() => document.getElementById("theme-switch").click());
	const darkAgain = await run(readTheme);
	check("the switch changes everything back to dark", isDarkPage(darkAgain), describeTheme(darkAgain));

	//--------------------------------------------------
	// Phone
	await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
	for(const tab of ["editor", "api", "manual", "github"]) {
		await run(name => document.getElementById("tab-"+name).click(), tab);
		await wait(200);
		const width = await run(() => document.documentElement.scrollWidth);
		check("the tab '"+tab+"' fits on a phone", width <= 390, width+" pixels");
		await takePicture("phone-"+tab);
	}
	await run(() => { document.getElementById("tab-editor").click(); document.querySelector("#editor .cfwq-timeframe-toggle").click(); });
	const picker = await run(() => {
		const { left, right } = document.querySelector("#editor .cfwq-timeframe-dropdown").getBoundingClientRect();
		return { left, right, width: document.documentElement.scrollWidth };
	});
	check("the time frame picker fits on a phone", picker.left >= 0 && picker.right <= 390 && picker.width <= 390, JSON.stringify(picker));
	await takePicture("phone-timeframe");
	await run(() => editor.openManual());
	const phoneManual = await run(readManualWindow);
	check("the window with the manual fits on a phone", isManualWindowOk(phoneManual), JSON.stringify(phoneManual));
	await takePicture("phone-manual-window");
	await send("Emulation.clearDeviceMetricsOverride");

	//--------------------------------------------------
	// Pages that only load one file of the folder dist
	const openPage = async (name, head) => {
		const file = path.join(output, name+".html");
		fs.writeFileSync(file, "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>"+name+"</title>\n"+head+"\n</head><body><div id=\"target\"></div><div id=\"manual\"></div></body></html>\n");
		loaded.length = 0;
		await send("Page.navigate", { url: pathToFileURL(file).href });
		await waitFor("page "+name, () => run(title => document.readyState === "complete" && document.title === title, name));
	};
	/** Address of a file in the folder dist, relative to the folder with the pictures. */
	const getScript = name => "<script src=\""+path.relative(output, path.join(root, "dist", name)).replaceAll("\\", "/")+"\"></script>";

	await openPage("bundle", getScript("cfwquery-bundle.js"));
	await addCountColored();
	await run(() => {
		window.editor = CFWQuery.createEditor("#target", { query: "| source random type=series records=120 seriesCount=3 | chart by=ITEM x=TIME y=COUNT height='220px' zoom=true pointlabels=true thresholds=[ [0, 50, 'cfw-green', 'Good'] ]", execute: true });
		CFWQuery.renderManual("#manual");
	});
	await waitFor("chart of the bundle", () => run(() => document.querySelector("#target canvas") !== null));
	await wait(500);
	const bundle = await run(() => ({
		  coloredPixels: window.countColored(document.querySelector("#target canvas"))
		, messages: [...document.querySelectorAll("#target .cfwq-message")].map(element => element.textContent)
		, hasAllPages: document.querySelectorAll("#manual nav button").length === CFWQuery.CFWQueryManual.getPages().length
		, keyword: getComputedStyle(document.querySelector("#target .cm-keyword")).color
		, globals: ["$", "jQuery", "moment", "Chart", "CodeMirror"].filter(name => window[name] !== undefined)
	}));
	bundle.editorHeight = await run(readEditorHeight);
	const files = loaded.map(({ url }) => url).filter(url => !url.endsWith("/bundle.html") && !url.startsWith("data:"));
	check("cfwquery-bundle.js works without any other file", bundle.coloredPixels > MIN_COLORED && bundle.messages.length === 0 && bundle.hasAllPages && bundle.keyword === "rgb(204, 23, 177)"
			&& bundle.editorHeight >= 130 && bundle.editorHeight <= 500 &&bundle.globals.length === 0 && files.length === 1, JSON.stringify({ ...bundle, files }));
	await takePicture("bundle");

	await openPage("core", getScript("cfwquery-core.js"));
	const core = await run(() => {
		const calls = [];
		window.open = (...parameters) => { calls.push(parameters[0]); return null; };
		CFWQuery.openManual();
		return { records: new CFWQuery("| source random records=7").execute().payload[0].records.length, calls };
	});
	check("cfwquery-core.js works alone, the manual is the website", core.records === 7 && core.calls.join() === "https://xresch.github.io/CFWQL-JS/", JSON.stringify(core));

	check("no errors in the console", errors.length === 0, errors.join("\n"));
}catch(e) {
	problems.push(e.message);
	console.log("FAILED  "+e.stack);
}

//--------------------------------------------------
// End
await close();

console.log("\n"+checks.count+" checks, "+problems.length+" problems. Pictures: .tools/browser");
process.exit(problems.length > 0 ? 1 : 0);
