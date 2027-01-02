/**************************************************************************************************************
 * Clicks on every tab and every example of index.html in an installed Chrome or Edge, and pastes and opens own
 * data. Needs internet access, also for the examples of the tab "Web".
 *
 *   npm run test:browser
 *   node scripts/test-browser-examples.mjs Charts Web      only these tabs
 *
 * The tabs are distributed to multiple browsers that run at the same time. The pictures are saved in the folder
 * .tools/browser, to check by eye what is shown.
 *
 * Functions that are passed to run() are executed in the page, all others in Node.js.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { getExpectedMessages } from "../test/support/exampleMessages.js";
import { createChecks, MIN_COLORED, output, startBrowser, wait, waitFor } from "./browser.mjs";

const BROWSER_COUNT = 4;

/** Names of the tabs, all tabs are checked if there are none. */
const selected = process.argv.slice(2);

const checks = createChecks();
const { check } = checks;

//#############################################################################################################
// Executed in the Page
//#############################################################################################################

/** Is true if the query has been executed. */
const isFinished = () => {
	const isBusy = document.querySelector("#editor [aria-busy=true]") !== null;
	const hasResult = document.querySelector("#editor .cfwq-result, #editor .cfwq-message") !== null;
	return !isBusy && hasResult;
};

/** Returns the values of all cells of the result as one text. */
const readCells = () => {
	if(document.querySelector("#editor [aria-busy=true]") !== null) { return ""; }
	return [...document.querySelectorAll("#editor tbody td")].map(cell => cell.textContent).join();
};

/** Describes what is visible in the results. */
const readResults = () => {
	const results = document.querySelector("#editor .cfwq-editor-results");
	const findAll = selector => [...results.querySelectorAll(selector)];

	return {
		  messages: findAll(".cfwq-message").map(element => element.textContent)
		, text: results.textContent.trim().length
		, height: results.offsetHeight
		// parts of a status display have no text, only a color
		, tiles: findAll("[class*=bg-cfw-]").filter(({ offsetWidth, offsetHeight }) => offsetWidth > 2 && offsetHeight > 2).length
		// number of pixels with a color, for every chart
		, colored: findAll("canvas").map(window.countColored)
		// small charts in the cells of a table
		, hasSmallCharts: results.querySelector("td canvas") !== null
		// a second scrollbar inside of the page
		, hidden: Math.max(0, ...findAll(".cfwq-result").map(element => element.scrollHeight - element.clientHeight))
		, isTooWide: document.documentElement.scrollWidth > window.innerWidth
	};
};

//#############################################################################################################
// Examples
//#############################################################################################################

/** Returns the number of colored pixels that every chart needs. Smaller charts have less of them. */
function getMinimumColored({ hasSmallCharts, colored }) {
	if(hasSmallCharts) { return 50; }
	if(colored.length > 1) { return 200; }
	return MIN_COLORED;
}

/*****************************************************************************************************
 * Reads the results until all charts are drawn. They are drawn step by step, and a slow computer
 * needs more time.
 *****************************************************************************************************/
async function readDrawnResults(run) {
	const MAX_ATTEMPTS = 10;
	let state;
	for(let i = 0; i < MAX_ATTEMPTS; i++) {
		state = await run(readResults);
		const minimum = getMinimumColored(state);
		state.isDrawn = state.colored.every(count => count > minimum);
		if(state.isDrawn) { break; }
		await wait(200);
	}
	return state;
}

/*****************************************************************************************************
 * Clicks on all examples of one tab. Every example must show something, must not show an unexpected
 * message, and must fit into the page.
 *****************************************************************************************************/
async function checkTab({ run, takePicture, errors }, tab) {

	//-------------------------------------------
	// Open the tab and read the names of the examples
	const names = await run(name => {
		const element = [...document.querySelectorAll("#example-tabs [role=tab]")]
				.find(candidate => candidate.textContent === name);
		element.click();

		const page = document.getElementById(element.getAttribute("aria-controls"));
		return [...page.querySelectorAll(".samples button")]
				.filter(button => button.offsetHeight > 0)
				.map(button => button.textContent);
	}, tab);
	check("tab '"+tab+"' shows its examples", names.length >= 5, names.join());

	for(const [index, name] of names.entries()) {
		//-------------------------------------------
		// Click on the example
		const countErrors = errors.length;
		await run(position => {
			document.querySelectorAll("#example-pages > :not([hidden]) .samples button")[position].click();
		}, index);
		await waitFor("result of "+name, () => run(isFinished), 30);
		await wait(500);

		//-------------------------------------------
		// Check the result
		const state = await readDrawnResults(run);
		const newErrors = errors.slice(countErrors);

		const hasContent = state.text > 0 || state.colored.length > 0 || state.tiles > 1;
		const isOk = state.messages.length === getExpectedMessages(tab, name).length
				&& state.height > 20
				&& hasContent
				&& state.isDrawn
				&& !state.isTooWide
				&& state.hidden <= 1
				&& newErrors.length === 0;
		check("example '"+tab+" / "+name+"'", isOk, JSON.stringify(state)+" "+newErrors.join("\n"));

		//-------------------------------------------
		// Take a picture
		await run(() => document.querySelector("#editor .cfwq-editor-results").scrollIntoView({ block: "end" }));
		await takePicture(("example-"+tab+"-"+name).toLowerCase().replace(/\W+/g, "-"));
	}
	await run(() => window.scrollTo(0, 0));
}

//#############################################################################################################
// Your Data
//#############################################################################################################

/** Returns the position of the center of an element. */
const getCenter = (run, id) => run(name => {
	const { left, top, width, height } = document.getElementById(name).getBoundingClientRect();
	return { x: left+width/2, y: top+height/2 };
}, id);

/** Returns the text next to the buttons, for example the name of the loaded file. */
const readStatus = run => run(() => document.getElementById("data-status").textContent);

/*****************************************************************************************************
 * A real paste with the keyboard: writes something, cuts it out and pastes it into the field.
 *****************************************************************************************************/
async function checkPaste({ run, send, takePicture }) {

	/** Presses Ctrl and a letter. The command is what the browser does with it. */
	const pressWithControl = async (letter, command) => {
		const CONTROL = 2;
		const upperCase = letter.toUpperCase();
		const event = {
			  key: letter
			, code: "Key"+upperCase
			, windowsVirtualKeyCode: upperCase.charCodeAt(0)
			, modifiers: CONTROL
		};
		await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...event, commands: [command] });
		await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
	};

	//-------------------------------------------
	// Write data and cut it out
	await run(() => document.getElementById("data-input").focus());
	await pressWithControl("a", "selectAll");
	await send("Input.insertText", { text: "CITY;PEOPLE\nZürich;400\nBern;130" });
	await pressWithControl("a", "selectAll");
	await pressWithControl("x", "cut");
	const value = await run(() => document.getElementById("data-input").value);
	check("the data can be cut out", value === "");

	//-------------------------------------------
	// Paste it
	await pressWithControl("v", "paste");
	await waitFor("the pasted data", async () => await run(readCells) === "Zürich,400,Bern,130");
	check("pasted data is shown immediately", true);
	await run(() => window.scrollTo(0, 0));
	await takePicture("your-data-pasted");
}

/*****************************************************************************************************
 * The button opens a window of the operating system, the browser answers it with a file.
 *****************************************************************************************************/
async function checkUpload({ run, send }) {

	//-------------------------------------------
	// Create the file
	const file = path.join(output, "upload.json");
	fs.writeFileSync(file, '[{"A": "from a file", "B": 1}]');

	//-------------------------------------------
	// Click on the button
	await send("Page.setInterceptFileChooserDialog", { enabled: true });
	const position = await getCenter(run, "data-open");
	for(const type of ["mousePressed", "mouseReleased"]) {
		await send("Input.dispatchMouseEvent", { type, ...position, button: "left", clickCount: 1 });
	}

	//-------------------------------------------
	// Choose the file
	const page = await send("DOM.getDocument");
	const { nodeId } = await send("DOM.querySelector", { nodeId: page.root.nodeId, selector: "#data-file" });
	await send("DOM.setFileInputFiles", { files: [file], nodeId });
	await waitFor("the uploaded file", async () => await run(readCells) === "from a file,1");
	check("an uploaded file is shown", await readStatus(run) === "Loaded: upload.json");
}

/*****************************************************************************************************
 * Drags a file over the field and drops it.
 *****************************************************************************************************/
async function checkDrop({ run, send, takePicture }) {

	//-------------------------------------------
	// Create the file
	const file = path.join(output, "dropped.xml");
	fs.writeFileSync(file, "<a><b>dropped</b></a>");

	const position = await getCenter(run, "data-input");
	const data = { items: [], files: [file], dragOperationsMask: 1 };
	const drag = type => send("Input.dispatchDragEvent", { type, ...position, data });

	//-------------------------------------------
	// Drag it over the field
	await drag("dragEnter");
	await drag("dragOver");
	const isHighlighted = await run(() => document.getElementById("data").classList.contains("is-dragging"));
	check("the area is highlighted while a file is dragged", isHighlighted);
	await takePicture("your-data-dragging");

	//-------------------------------------------
	// Drop it
	await drag("drop");
	await waitFor("the dropped file", async () => (await run(readCells)).includes("dropped"));
	check("a dropped file is shown", await readStatus(run) === "Loaded: dropped.xml");
}

/*****************************************************************************************************
 * Opens the next tab with the keyboard.
 *****************************************************************************************************/
async function checkTabsWithKeyboard({ run, press }) {
	await run(() => document.getElementById("example-tab-your-data").focus());
	await press("ArrowRight", "ArrowRight", 39);

	const isSwitched = await run(() => {
		const isVisible = id => document.getElementById(id).offsetHeight > 0;
		return document.activeElement.textContent === "Display"
				&& !isVisible("data")
				&& isVisible("examples-display");
	});
	check("the tabs can be switched with the arrow keys", isSwitched);
}

/*****************************************************************************************************
 * The tabs and the field for the data must not be wider than a phone.
 *****************************************************************************************************/
async function checkPhone({ run, send, takePicture }) {
	const WIDTH = 390;
	await send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: 844, deviceScaleFactor: 1, mobile: true });
	await run(() => {
		document.getElementById("example-tab-your-data").click();
		window.scrollTo(0, 0);
	});
	await wait(200);

	check("the examples fit on a phone", await run(() => document.documentElement.scrollWidth) <= WIDTH);
	await takePicture("phone-your-data");
	await send("Emulation.clearDeviceMetricsOverride");
}

//#############################################################################################################
// Execution
//#############################################################################################################

/** The names of the tabs that have not been checked yet. Is created by the first browser that has opened the page. */
let queue = null;
let setQueueReady;
const queueIsReady = new Promise(resolve => { setQueueReady = resolve; });

/*****************************************************************************************************
 * Reads the tabs of the page. The tabs with the most examples are the first ones, so that the last
 * browser does not run alone at the end.
 *****************************************************************************************************/
async function readTabNames(run) {
	const tabs = await run(() => [...document.querySelectorAll("#example-tabs [role=tab]")].map(tab => {
		const page = document.getElementById(tab.getAttribute("aria-controls"));
		return { name: tab.textContent, count: page.querySelectorAll(".samples button").length };
	}));
	return tabs
			.filter(({ name }) => selected.length === 0 || selected.includes(name))
			.sort((a, b) => b.count - a.count)
			.map(({ name }) => name);
}

/*****************************************************************************************************
 * Starts one browser that checks tabs until there are no more of them.
 *****************************************************************************************************/
async function work() {
	const browser = await startBrowser(150);
	try {
		//-------------------------------------------
		// Open the page
		await browser.openExamplePage();
		if(queue === null) {
			const names = await readTabNames(browser.run);
			// another browser could have been faster
			queue ??= names;
			setQueueReady();
		}
		await queueIsReady;

		//-------------------------------------------
		// Check the tabs
		while(queue.length > 0) {
			const tab = queue.shift();
			await checkTab(browser, tab);
			if(tab === "Your Data") {
				await checkPaste(browser);
				await checkUpload(browser);
				await checkDrop(browser);
				await checkTabsWithKeyboard(browser);
				await checkPhone(browser);
			}
		}
		check("no errors in the console", browser.errors.length === 0, browser.errors.join("\n"));
	}catch(e) {
		checks.problems.push(e.message);
		console.log("FAILED  "+e.stack);
	}finally {
		await browser.close();
	}
}

const start = Date.now();
await Promise.all(Array.from({ length: BROWSER_COUNT }, work));

const seconds = Math.round((Date.now() - start) / 1000);
console.log("\n"+checks.count+" checks, "+checks.problems.length+" problems, "+seconds+" seconds. Pictures: .tools/browser");
process.exit(checks.problems.length > 0 || checks.count === 0 ? 1 : 0);
