/**************************************************************************************************************
 * Opens the print view of multiple queries in an installed Chrome or Edge, and checks that everything gets
 * printed: paper cannot be scrolled, so nothing is allowed to be hidden behind a scrollbar or outside of the page.
 * Needs internet access for the libraries.
 *
 *   npm run test:browser
 *   node scripts/test-browser-print.mjs wide sticky      only these queries
 *
 * The printed pages are saved as PDF files and as pictures in the folder .tools/browser, to check them by eye.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { createChecks, output, startBrowser, waitFor } from "./browser.mjs";

const QUERIES = {
	  "all columns": "| source random records=60"
	, "few columns": "| source random records=60 | keep FIRSTNAME, VALUE"
	// more columns than there is space for, also on the screen
	, wide: "| source random records=20 type=rpgcharacters"
	, "20 columns": "| source random records=20 | keep LASTNAME | set "+Array.from({ length: 20 }, (value, index) => "NAME_"+index+"=LASTNAME").join(" ")
	// has its own area to scroll the records below the header
	, sticky: "| source random records=100 | keep FIRSTNAME, VALUE | display sticky=true"
	, "long texts": "| source empty records=3 | set A='"+"x".repeat(400)+"' B='"+"word ".repeat(100)+"' C=5"
	, csv: "| source random records=20 | display as=csv"
	, json: "| source random records=5 | set LONG='"+"y".repeat(300)+"' | display as=json"
	, texttable: "| source random records=20 | display as=texttable"
	, "table in cells": "| source random records=40 | stats by=LIKES_TIRAMISU PEOPLE=records() | displayfields fields=PEOPLE as=table height='100px' visiblefields=[FIRSTNAME, LASTNAME, URL]"
};
const selected = process.argv.slice(2);
const checks = createChecks();
const { check } = checks;

/** The width of the paper without its margins, in pixels: the smaller one of A4 and Letter, with the default margins of the browser. */
const PAPER_WIDTH = { portrait: 718, landscape: 979 };

/**************************************************************************************************************
 * Is executed in the print view: finds everything that cannot be seen completely.
 **************************************************************************************************************/
const readView = () => {
	const hidden = [...document.querySelectorAll(".cfwq, .cfwq *")].filter(element => {
		const { overflowX, overflowY } = getComputedStyle(element);
		// a cell never hides something, but content that is larger covers the next cells
		const isCell = element.matches("td, th, .cfwq-nested");
		return ((isCell || overflowX !== "visible") && element.scrollWidth > element.clientWidth + 1)
			|| ((isCell || overflowY !== "visible") && element.scrollHeight > element.clientHeight + 1);
	});
	return {
		  hidden: hidden.slice(0, 3).map(element => "."+element.className+" shows "+element.clientWidth+"x"+element.clientHeight+" of "+element.scrollWidth+"x"+element.scrollHeight)
		, width: document.documentElement.scrollWidth
		, rows: document.querySelectorAll("tbody tr").length
	};
};

const { send, run, press, waitForWindow, openExamplePage, close, errors } = await startBrowser(90);

/**************************************************************************************************************
 * Executes a query and opens its print view with the mouse, otherwise the browser would block the window.
 **************************************************************************************************************/
async function openPrintView(query, isLandscape) {
	await run(async (text, landscape) => {
		editor.setQuery(text);
		await editor.execute();
		[...document.querySelectorAll("#editor button")].find(button => button.textContent === "Print").click();
		document.querySelector(".cfwq-modal input[type=checkbox]").checked = landscape;
	}, query+" | display print=true", isLandscape);
	const point = await run(() => {
		const button = [...document.querySelectorAll(".cfwq-modal button")].find(element => element.textContent === "Create Print View");
		button.scrollIntoView({ block: "center" });
		const { left, top, width, height } = button.getBoundingClientRect();
		return { x: left+width/2, y: top+height/2 };
	});
	for(const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, ...point, button: "left", clickCount: 1 }); }
	const view = await waitForWindow();
	await waitFor("the styles of the print view", () => view.run(() => document.querySelector(".cfwq") !== null && getComputedStyle(document.querySelector(".cfwq *")).boxSizing === "border-box"));
	return view;
}

try {
	await openExamplePage();
	for(const [name, query] of Object.entries(QUERIES)) {
		if(selected.length > 0 && !selected.includes(name)) { continue; }

		const isLandscape = (name === "wide");
		const view = await openPrintView(query, isLandscape);

		const screen = await view.run(readView);
		check(name+": no scrollbars in the print view", screen.hidden.length === 0, JSON.stringify(screen));

		const width = PAPER_WIDTH[isLandscape ? "landscape" : "portrait"];
		await view.send("Emulation.setEmulatedMedia", { media: "print" });
		await view.send("Emulation.setDeviceMetricsOverride", { width, height: 1000, deviceScaleFactor: 1, mobile: false });
		const paper = await view.run(readView);
		check(name+": everything is on the paper", paper.hidden.length === 0 && paper.width <= width,JSON.stringify(paper));
		const { data: picture } = await view.send("Page.captureScreenshot", { format: "png" });
		const filename = path.join(output, "print-"+name.replaceAll(" ", "-"));
		fs.writeFileSync(filename+".png", Buffer.from(picture, "base64"));
		await view.send("Emulation.clearDeviceMetricsOverride");
		await view.send("Emulation.setEmulatedMedia", { media: "" });

		const { data } = await view.send("Page.printToPDF", { printBackground: true, preferCSSPageSize: true });
		fs.writeFileSync(filename+".pdf", Buffer.from(data, "base64"));

		await view.close();
		await press("Escape", "Escape", 27);
	}
	check("no errors in the console", errors.length === 0, errors.join("\n"));
}catch(e) {
	checks.problems.push(e.message);
	console.log("FAILED  "+e.stack);
}finally {
	await close();
}

console.log("\n"+checks.count+" checks, "+checks.problems.length+" problems. Printed pages: .tools/browser");
process.exit(checks.problems.length > 0 || checks.count === 0 ? 1 : 0);
