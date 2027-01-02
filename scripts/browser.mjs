/**************************************************************************************************************
 * Starts an installed Chrome or Edge without a window, and controls it with the protocol of its developer tools.
 * Every browser has its own empty profile, so multiple of them can run at the same time.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Folder for the pictures, is ignored by git. */
export const output = path.join(root, ".tools/browser");

const BROWSERS = [
	  process.env.CFWQUERY_BROWSER
	, "C:/Program Files/Google/Chrome/Application/chrome.exe"
	, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
	, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
	, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"
];

export const wait = millis => new Promise(resolve => setTimeout(resolve, millis));

export async function waitFor(what, condition, seconds = 15) {
	const end = Date.now() + seconds*1000;
	while(Date.now() < end) {
		const value = await condition();
		if(value) { return value; }
		await wait(50);
	}
	throw new Error("Waited "+seconds+" seconds for: "+what);
}

/**************************************************************************************************************
 * Counts the checks and writes them to the console.
 **************************************************************************************************************/
export function createChecks() {
	const checks = {
		  count: 0
		, problems: []
		, check: (name, condition, details = "") => {
			checks.count++;
			console.log((condition ? "ok      " : "FAILED  ")+name+(condition ? "" : "  "+details));
			if(!condition) { checks.problems.push(name); }
		}
	};
	return checks;
}

/**************************************************************************************************************
 * Counts pixels with a color, but not the gray and black ones of lines and texts. Is executed in the page.
 **************************************************************************************************************/
const countColored = canvas => {
	if(canvas.width === 0 || canvas.height === 0) { return 0; }
	const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
	let count = 0;
	for(let i = 0; i < data.length; i += 4) {
		if(data[i+3] > 60 && Math.max(data[i], data[i+1], data[i+2]) - Math.min(data[i], data[i+1], data[i+2]) > 40) { count++; }
	}
	return count;
};

/** The colored rectangles of a legend are smaller than this, so a chart that only has a legend is a problem. */
export const MIN_COLORED = 700;

/**************************************************************************************************************
 * Connects to a page of the browser.
 * @param onEvent function(method, params) for everything the browser tells without being asked
 * @return function send(method, params) that returns a promise with the answer
 **************************************************************************************************************/
async function connect(url, onEvent = () => {}) {

	const pending = new Map();
	let id = 0;

	const socket = new WebSocket(url);
	await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
	socket.onmessage = ({ data }) => {
		const { id: answerID, result, error, method, params } = JSON.parse(data);
		if(answerID === undefined) { onEvent(method, params); return; }
		const { resolve, reject } = pending.get(answerID);
		pending.delete(answerID);
		if(error) { reject(new Error(error.message)); } else { resolve(result); }
	};
	return (method, params = {}) => new Promise((resolve, reject) => {
		pending.set(++id, { resolve, reject });
		socket.send(JSON.stringify({ id, method, params }));
	});
}

/** Creates the function run(func, ...parameters) that executes a function in the page. */
const createRun = send => async (func, ...parameters) => {
	const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: "("+func+")(..."+JSON.stringify(parameters)+")", returnByValue: true, awaitPromise: true });
	if(exceptionDetails) { throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text); }
	return result.value;
};

/**************************************************************************************************************
 * @param seconds the browser is stopped after this time, whatever happens
 * @return object with the functions to use the browser. close() has to be called at the end
 **************************************************************************************************************/
export async function startBrowser(seconds = 90) {

	const executable = BROWSERS.find(file => file && fs.existsSync(file));
	if(executable === undefined) {
		console.error("No browser was found. Set the environment variable CFWQUERY_BROWSER to the path of Chrome or Edge.");
		process.exit(1);
	}

	fs.mkdirSync(output, { recursive: true });
	const profile = fs.mkdtempSync(path.join(output, "profile-"));
	const browser = spawn(executable, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir="+profile, "--no-first-run"
			, "--no-default-browser-check", "--disable-background-networking", "--disable-sync", "--window-size=1440,1000", "about:blank"], { stdio: "ignore" });

	const limit = setTimeout(() => { console.error("Stopped, not finished after "+seconds+" seconds."); browser.kill("SIGKILL"); process.exit(1); }, seconds*1000);

	const errors = [];
	const loaded = [];
	let send = null;

	const close = async () => {
		if(send !== null) { await Promise.race([send("Browser.close").catch(() => {}), wait(2000)]); }
		clearTimeout(limit);
		if(browser.exitCode === null) {
			const isClosed = await Promise.race([new Promise(resolve => browser.once("exit", () => resolve(true))), wait(5000)]);
			if(!isClosed) { browser.kill("SIGKILL"); }
		}
		// only the profile that was created above
		try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* is ignored by git */ }
	};

	const onEvent = (method, params) => {
		if(method === "Runtime.exceptionThrown") { errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text); }
		else if(method === "Log.entryAdded" && params.entry.level === "error") { errors.push(params.entry.text+" "+(params.entry.url ?? "")); }
		else if(method === "Network.responseReceived") { loaded.push(params.response); }
	};

	let getPages;
	let mainPage;
	try {
		const portFile = path.join(profile, "DevToolsActivePort");
		const port = await waitFor("start of the browser", () => fs.existsSync(portFile) && fs.readFileSync(portFile, "utf8").split("\n")[0]);
		getPages = async () => (await (await fetch("http://127.0.0.1:"+port+"/json")).json()).filter(({ type }) => type === "page");
		[mainPage] = await getPages();
		send = await connect(mainPage.webSocketDebuggerUrl, onEvent);
	}catch(e) {
		await close();
		throw e;
	}

	const run = createRun(send);

	/** Waits for a window that is opened by the page, returns the functions { send, run, close } for it. */
	const waitForWindow = async () => {
		const opened = await waitFor("a new window", async () => (await getPages()).find(({ id }) => id !== mainPage.id));
		const sendToWindow = await connect(opened.webSocketDebuggerUrl);
		return {
			  send: sendToWindow
			, run: createRun(sendToWindow)
			, close: async () => {
				await sendToWindow("Page.close");
				await waitFor("the end of the window", async () => (await getPages()).length === 1);
			}
		};
	};
	const takePicture = async name => {
		const { data } = await send("Page.captureScreenshot", { format: "png" });
		fs.writeFileSync(path.join(output, name+".png"), Buffer.from(data, "base64"));
	};
	const press = async (key, code, keyCode, modifiers = 0) => {
		await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: keyCode, modifiers });
		await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode, modifiers });
	};
	/** Makes window.countColored() available in the current page. */
	const addCountColored = () => send("Runtime.evaluate", { expression: "window.countColored = "+countColored });

	/** Opens index.html or another example page and waits for the result of the first query. Search is for example "?a=1". */
	const openExamplePage = async (search = "", file = "index.html") => {
		await send("Page.navigate", { url: pathToFileURL(path.join(root, file)).href+search });
		// the query of a link is not executed
		const first = search.includes("cfwquery=") ? "#editor .CodeMirror" : "#editor .cfwq-result";
		await waitFor("first result", () => run((address, selector) => window.location.search === address && document.readyState === "complete"
				&& document.querySelector(selector) !== null, search, first));
		await addCountColored();
	};

	for(const domain of ["Page", "Runtime", "Log", "Network"]) { await send(domain+".enable"); }

	return { send, run, waitForWindow, takePicture, press, addCountColored, openExamplePage, close, errors, loaded };
}
