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
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { createChecks, MIN_COLORED, output, startBrowser, wait, waitFor } from "./browser.mjs";

const BROWSER_COUNT = 4;
const selected = process.argv.slice(2);
const checks = createChecks();
const { check } = checks;

/** Is executed in the page. */
const isFinished = () => document.querySelector("#editor [aria-busy=true]") === null && document.querySelector("#editor .cfwq-result, #editor .cfwq-message") !== null;

/**************************************************************************************************************
 * Is executed in the page: describes the results.
 **************************************************************************************************************/
const readResults = () => {
	const results = document.querySelector("#editor .cfwq-editor-results");
	return {
		  messages: [...results.querySelectorAll(".cfwq-message")].map(element => element.textContent)
		, text: results.textContent.trim().length
		, height: results.offsetHeight
		// parts of a status display have no text, only a color
		, tiles: [...results.querySelectorAll("[class*=bg-cfw-]")].filter(({ offsetWidth, offsetHeight }) => offsetWidth > 2 && offsetHeight > 2).length
		, colored: [...results.querySelectorAll("canvas")].map(window.countColored)
		// small charts in the cells of a table
		, hasSmallCharts: results.querySelector("td canvas") !== null
		// a second scrollbar inside of the page
		, hidden: Math.max(0, ...[...results.querySelectorAll(".cfwq-result")].map(element => element.scrollHeight - element.clientHeight))
		, isTooWide: document.documentElement.scrollWidth > window.innerWidth
	};
};

/**************************************************************************************************************
 * All examples of one tab.
 **************************************************************************************************************/
async function checkTab({ run, takePicture, errors }, tab) {

	const names = await run(name => {
		const element = [...document.querySelectorAll("#example-tabs [role=tab]")].find(candidate => candidate.textContent === name);
		element.click();
		return [...document.getElementById(element.getAttribute("aria-controls")).querySelectorAll(".samples button")].filter(button => button.offsetHeight > 0).map(button => button.textContent);
	}, tab);
	check("tab '"+tab+"' shows its examples", names.length >= 5, names.join());

	for(const [index, name] of names.entries()) {
		const errorsBefore = errors.length;
		await run(position => document.querySelectorAll("#example-pages > :not([hidden]) .samples button")[position].click(), index);
		await waitFor("result of "+name, () => run(isFinished), 30);
		await wait(500);
		// charts are drawn step by step, a slow computer needs more time
		let state;
		for(let i = 0; i < 10; i++) {
			state = await run(readResults);
			const minimum = state.hasSmallCharts ? 50 : (state.colored.length > 1 ? 200 : MIN_COLORED);
			state.isDrawn = state.colored.every(count => count > minimum);
			if(state.isDrawn) { break; }
			await wait(200);
		}
		const isOk = state.messages.length === 0 && state.height > 20 && (state.text > 0 || state.colored.length > 0 || state.tiles > 1) && state.isDrawn && !state.isTooWide && state.hidden <= 1 && errors.length === errorsBefore;
		check("example '"+tab+" / "+name+"'", isOk, JSON.stringify(state)+" "+errors.slice(errorsBefore).join("\n"));
		await run(() => document.querySelector("#editor .cfwq-editor-results").scrollIntoView({ block: "end" }));
		await takePicture(("example-"+tab+"-"+name).toLowerCase().replace(/\W+/g, "-"));
	}
	await run(() => window.scrollTo(0, 0));
}

/**************************************************************************************************************
 * The tab "Your Data", used with the mouse and the keyboard.
 **************************************************************************************************************/
async function checkYourData({ run, send, press, takePicture }) {

	const CONTROL = 2;
	const readCells = () => (document.querySelector("#editor [aria-busy=true]") !== null) ? "" : [...document.querySelectorAll("#editor tbody td")].map(cell => cell.textContent).join();
	const getCenter = id => run(name => {
		const { left, top, width, height } = document.getElementById(name).getBoundingClientRect();
		return { x: left+width/2, y: top+height/2 };
	}, id);

	// a real paste: writes something, cuts it out and pastes it into the selected field
	await run(() => document.getElementById("data-input").focus());
	const edit = async (key, command) => {
		await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code: "Key"+key.toUpperCase(), windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0), modifiers: CONTROL, commands: [command] });
		await send("Input.dispatchKeyEvent", { type: "keyUp", key, code: "Key"+key.toUpperCase(), windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0), modifiers: CONTROL });
	};
	await edit("a", "selectAll");
	await send("Input.insertText", { text: "CITY;PEOPLE\nZürich;400\nBern;130" });
	await edit("a", "selectAll");
	await edit("x", "cut");
	check("the data can be cut out", await run(() => document.getElementById("data-input").value) === "");
	await edit("v", "paste");
	await waitFor("the pasted data", async () => await run(readCells) === "Zürich,400,Bern,130");
	check("pasted data is shown immediately", true);
	await run(() => window.scrollTo(0, 0));
	await takePicture("your-data-pasted");

	// the button opens a window of the operating system, the browser answers it with this file
	const file = path.join(output, "upload.json");
	fs.writeFileSync(file, '[{"A": "from a file", "B": 1}]');
	await send("Page.setInterceptFileChooserDialog", { enabled: true });
	const { x, y } = await getCenter("data-open");
	for(const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); }
	const { root: { nodeId } } = await send("DOM.getDocument");
	const input = await send("DOM.querySelector", { nodeId, selector: "#data-file" });
	await send("DOM.setFileInputFiles", { files: [file], nodeId: input.nodeId });
	await waitFor("the uploaded file", async () => await run(readCells) === "from a file,1");
	check("an uploaded file is shown", await run(() => document.getElementById("data-status").textContent) === "Loaded: upload.json");

	const dropped = path.join(output, "dropped.xml");
	fs.writeFileSync(dropped, "<a><b>dropped</b></a>");
	const target = await getCenter("data-input");
	const data = { items: [], files: [dropped], dragOperationsMask: 1 };
	await send("Input.dispatchDragEvent", { type: "dragEnter", ...target, data });
	await send("Input.dispatchDragEvent", { type: "dragOver", ...target, data });
	check("the area is highlighted while a file is dragged", await run(() => document.getElementById("data").classList.contains("is-dragging")));
	await takePicture("your-data-dragging");
	await send("Input.dispatchDragEvent", { type: "drop", ...target, data });
	await waitFor("the dropped file", async () => (await run(readCells)).includes("dropped"));
	check("a dropped file is shown", await run(() => document.getElementById("data-status").textContent) === "Loaded: dropped.xml");

	// tabs with the keyboard
	await run(() => document.getElementById("example-tab-your-data").focus());
	await press("ArrowRight", "ArrowRight", 39);
	check("the tabs can be switched with the arrow keys", await run(() => document.activeElement.textContent === "Display" && document.getElementById("data").offsetHeight === 0 && document.getElementById("examples-display").offsetHeight > 0));

	await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
	await run(() => { document.getElementById("example-tab-your-data").click(); window.scrollTo(0, 0); });
	await wait(200);
	check("the examples fit on a phone", await run(() => document.documentElement.scrollWidth) <= 390);
	await takePicture("phone-your-data");
	await send("Emulation.clearDeviceMetricsOverride");
}

/**************************************************************************************************************
 * Execution
 **************************************************************************************************************/
let queue = null;
/** Is set by the first browser that has opened the page. */
let setQueue;
const isQueueReady = new Promise(resolve => { setQueue = resolve; });

async function work() {
	const browser = await startBrowser(150);
	try {
		await browser.openExamplePage();
		if(queue === null) {
			const tabs = await browser.run(() => [...document.querySelectorAll("#example-tabs [role=tab]")].map(tab => ({
				name: tab.textContent, count: document.getElementById(tab.getAttribute("aria-controls")).querySelectorAll(".samples button").length })));
			// the tabs with the most examples first, so that the last browser does not run alone at the end
			queue ??= tabs.filter(({ name }) => selected.length === 0 || selected.includes(name)).sort((a, b) => b.count - a.count).map(({ name }) => name);
			setQueue();
		}
		await isQueueReady;
		while(queue.length > 0) {
			const tab = queue.shift();
			await checkTab(browser, tab);
			if(tab === "Your Data") { await checkYourData(browser); }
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
console.log("\n"+checks.count+" checks, "+checks.problems.length+" problems, "+Math.round((Date.now()-start)/1000)+" seconds. Pictures: .tools/browser");
process.exit(checks.problems.length > 0 || checks.count === 0 ? 1 : 0);
