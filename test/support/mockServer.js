/**************************************************************************************************************
 * A small web server for the tests of source web. Only reachable on this computer.
 *
 * The requests of the source are synchronous and block the thread of the tests, therefore the server runs in
 * its own thread.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import http from "node:http";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";

const IS_SERVER = !isMainThread && workerData?.isMockServer === true;

const PEOPLE = [{ NAME: "Aurora", VALUE: 42, TIME: 1000 }, { NAME: "Hera", VALUE: 7, TIME: 5000 }, "not an object"];

const ANSWERS = {
	  "/people.json": () => ["application/json", JSON.stringify(PEOPLE)]
	, "/object.json": () => ["application/json", '{"NAME": "Single"}']
	, "/lines.json": () => ["text/plain", '{"A": 1}\n{"A": 2}\n']
	, "/people.csv": () => ["text/csv", 'NAME;VALUE\n"Aurora; the first";42\nHera;7\n']
	, "/people.xml": () => ["application/xml", '<people><person id="1">Aurora</person><person id="2">Hera</person></people>']
	, "/page.html": () => ["text/html", "<html><body><h1 id='title'>Hello</h1><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table></body></html>"]
	, "/plain.txt": () => ["text/plain; charset=utf-8", "first line äöü\nsecond line"]
	, "/broken.json": () => ["application/json", "{ this is not json ]["]
	, "/permitted.json": () => ["application/json", '[{"A": "cors"}]', { "Access-Control-Allow-Origin": "*" }]
};

if(IS_SERVER) {
	const server = http.createServer((request, response) => {
		const url = new URL(request.url, "http://localhost");
		let body = "";
		request.on("data", chunk => { body += chunk; });
		request.on("end", () => {
			const send = (status, type, content, headers = {}) => {
				response.writeHead(status, { "Content-Type": type, "X-Test": "yes", ...headers });
				response.end(content);
			};

			if(url.pathname === "/echo") {
				send(200, "application/json", JSON.stringify({ METHOD: request.method, URL: request.url, BODY: body, HEADERS: request.headers }));
			}else if(url.pathname === "/page") {
				const page = Number(url.searchParams.get("nr"));
				send(200, "application/json", JSON.stringify([{ PAGE: page, NEXT: (page < 3) ? page + 1 : null }]));
			}else if(url.pathname === "/api/episode") {
				// same structure as https://rickandmortyapi.com/api/episode, but with 2 episodes per page
				const page = Number(url.searchParams.get("page"));
				const getAddress = number => (number >= 1 && number <= 3) ? "http://"+request.headers.host+"/api/episode?page="+number : null;
				if(getAddress(page) === null) { send(404, "application/json", '{"error":"There is nothing here"}'); return; }
				send(200, "application/json", JSON.stringify({
					  info: { count: 6, pages: 3, next: getAddress(page + 1), prev: getAddress(page - 1) }
					, results: [page * 2 - 1, page * 2].map(id => ({ id, name: "Name "+id, air_date: "December 2, 2013", episode: "S01E0"+id, url: "http://"+request.headers.host+"/api/episode/"+id }))
				}));
			}else if(url.pathname === "/slow") {
				setTimeout(() => send(200, "application/json", '[{"A": "slow"}]', { "Access-Control-Allow-Origin": "*" }), Number(url.searchParams.get("millis")));
			}else if(url.pathname === "/missing") {
				send(404, "application/json", '{"error": "not found"}');
			}else if(ANSWERS[url.pathname] !== undefined) {
				const [type, content, headers] = ANSWERS[url.pathname]();
				send(200, type, content, headers);
			}else {
				send(500, "text/plain", "unknown path of the mock server");
			}
		});
	});
	server.listen(0, "127.0.0.1", () => parentPort.postMessage(server.address().port));
}

/**************************************************************************************************************
 * Starts the server.
 * @return {Promise<{url: string, stop: function}>} url is like "http://127.0.0.1:1234"
 **************************************************************************************************************/
export async function startMockServer() {
	const worker = new Worker(new URL(import.meta.url), { workerData: { isMockServer: true }, execArgv: [] });
	const port = await new Promise((resolve, reject) => { worker.once("message", resolve); worker.once("error", reject); });
	return { url: "http://127.0.0.1:"+port, stop: () => worker.terminate() };
}
