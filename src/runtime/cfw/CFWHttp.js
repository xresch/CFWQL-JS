/**************************************************************************************************************
 * Sends the requests to web servers, used by the source web.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JsonObject } from "../gson/Gson.js";
import { HashMap } from "../java/JavaCollections.js";
import { JavaEnum } from "../java/JavaEnum.js";
import { Base64 } from "../java/JavaUtils.js";
import { CFWConfig } from "./CFWConfig.js";
import { CFWLog } from "./CFWLog.js";

/**************************************************************************************************************
 * Ways to log in to a web server. A browser can only send the first two by itself.
 **************************************************************************************************************/
export class CFWHttpAuthMethod extends JavaEnum {
	static BASIC = new CFWHttpAuthMethod("BASIC", 0);
	static BASIC_HEADER = new CFWHttpAuthMethod("BASIC_HEADER", 1);
	static DIGEST = new CFWHttpAuthMethod("DIGEST", 2);
	static NTLM = new CFWHttpAuthMethod("NTLM", 3);
	static KERBEROS = new CFWHttpAuthMethod("KERBEROS", 4);
}

/**************************************************************************************************************
 * The response of a web server.
 **************************************************************************************************************/
export class CFWHttpResponse {

	url = null;
	body = null;
	status = 500;
	duration = -1;
	headers = [];
	error = false;
	message = null;

	constructor(url) { this.url = url; }

	errorOccured() { return this.error; }
	errorMessage() { return this.message; }
	getURL() { return this.url; }
	getStatus() { return this.status; }
	getDuration() { return this.duration; }
	getHeaders() { return this.headers; }
	getResponseBody() { return this.body; }

	getHeadersAsJson() {
		const object = new JsonObject();
		for(const [name, value] of this.headers) { object.addProperty(name, value); }
		return object;
	}
}

/**************************************************************************************************************
 * Creates and sends a request.
 *
 * If a query is executed with execute(), the request is synchronous as well: the page does not react until the
 * response is there. Browsers show a deprecation warning in the console for this.
 **************************************************************************************************************/
export class CFWHttpRequestBuilder {

	static logger = CFWLog.getLogger("CFWHttpRequestBuilder");

	/** Browsers do not allow to set these headers. */
	static FORBIDDEN_HEADERS = ["accept-charset", "accept-encoding", "access-control-request-headers", "access-control-request-method"
		, "connection", "content-length", "cookie", "date", "dnt", "expect", "host", "keep-alive", "origin", "referer", "set-cookie"
		, "te", "trailer", "transfer-encoding", "upgrade", "user-agent", "via"];

	method = "GET";
	requestHeaders = new HashMap();
	requestBody = null;
	authMethod = null;
	username = null;
	password = null;

	// set by start(), used by finish()
	request = null;
	startMillis = 0;
	error = null;

	constructor(url) { this.url = url; }

	GET() { this.method = "GET"; return this; }
	POST() { this.method = "POST"; return this; }
	body(content) { this.requestBody = content; return this; }

	headers(headerMap) {
		for(const entry of headerMap.entrySet()) { this.requestHeaders.put(entry.getKey().trim().toLowerCase(), entry.getValue()); }
		return this;
	}

	setAuthCredentials(authMethod, username, password) {
		this.authMethod = authMethod ?? CFWHttpAuthMethod.BASIC;
		this.username = username;
		this.password = password ?? "";
		return this;
	}

	/******************************************************************************************************
	 * Sends the request. Call finish() afterwards to get the response.
	 * @param isAsync true to return a promise that is resolved when the response is there or if there was a
	 *        problem, false to wait for the response
	 ******************************************************************************************************/
	start(isAsync) {

		const log = new CFWLog(CFWHttpRequestBuilder.logger);
		const fail = message => {
			this.error = new Error(message);
			log.severe(message);
		};

		if(typeof globalThis.XMLHttpRequest === "undefined") {
			return fail("Requests to a URL need a browser: XMLHttpRequest is not available.");
		}

		//---------------------------------
		// Authentication
		if(this.username != null) {
			if(this.authMethod !== CFWHttpAuthMethod.BASIC && this.authMethod !== CFWHttpAuthMethod.BASIC_HEADER) {
				return fail("The authentication method '"+this.authMethod.name().toLowerCase()+"' is not supported in a browser. Use 'basic' instead.");
			}
			this.requestHeaders.put("authorization", "Basic "+Base64.encode(this.username+":"+this.password));
		}

		//---------------------------------
		// Default content type, same as in Java
		if(this.requestBody != null && !this.requestHeaders.containsKey("content-type")) {
			this.requestHeaders.put("content-type", "text/plain; charset=UTF-8");
		}

		//---------------------------------
		// Send
		this.startMillis = Date.now();
		try {
			const request = new globalThis.XMLHttpRequest();
			request.open(this.method, this.url, isAsync);
			for(const entry of this.requestHeaders.entrySet()) {
				const name = entry.getKey();
				if(CFWHttpRequestBuilder.FORBIDDEN_HEADERS.includes(name) || /^(proxy-|sec-)/.test(name)) {
					log.warn("The header '"+name+"' was ignored, browsers do not allow to set it.");
					continue;
				}
				request.setRequestHeader(name, entry.getValue());
			}
			this.request = request;
			if(!isAsync) { request.send(this.requestBody); return; }

			return new Promise(resolve => {
				// browsers only permit a timeout for asynchronous requests
				request.timeout = CFWConfig.getConfigAsInt(null, "Query Time Limit") * 1000;
				request.onloadend = () => resolve();
				request.send(this.requestBody);
			});
		}catch(e) {
			this.error = e;
			log.warn("Exception occured during HTTP request:"+e.message, e);
		}
	}

	/******************************************************************************************************
	 * Returns the response of the request that was sent with start(). Errors are added to the messages.
	 ******************************************************************************************************/
	finish() {

		const response = new CFWHttpResponse(this.url);
		response.duration = Date.now() - this.startMillis;
		if(this.error !== null) {
			response.error = true;
			response.message = this.error.message;
			return response;
		}

		const request = this.request;
		try {
			if(request.status === 0) { throw new Error("The request did not get a response."); }

			response.status = request.status;
			response.body = request.responseText;
			if(request.responseURL) { response.url = request.responseURL; }
			response.headers = (request.getAllResponseHeaders() ?? "").trim().split(/[\r\n]+/)
				.filter(line => line.includes(":"))
				.map(line => [line.substring(0, line.indexOf(":")).trim(), line.substring(line.indexOf(":") + 1).trim()]);
		}catch(e) {
			response.error = true;
			response.message = e.message;
			new CFWLog(CFWHttpRequestBuilder.logger).warn("Exception occured during HTTP request:"+e.message, e);
		}
		return response;
	}
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export class CFWHttp {

	static newRequestBuilder(url) { return new CFWHttpRequestBuilder(url); }

	/** Like java.net.URLEncoder: blanks are "+", and only letters, digits and ".-*_" stay as they are. */
	static encode(toEncode) {
		if(toEncode == null) { return ""; }
		return encodeURIComponent(toEncode.toWellFormed?.() ?? toEncode)
				.replace(/[!'()~]/g, char => "%"+char.charCodeAt(0).toString(16).toUpperCase())
				.replaceAll("%20", "+");
	}

	/** Like java.net.URLDecoder: invalid bytes are replaced, an incomplete % throws an exception. */
	static decode(toDecode) {
		if(toDecode == null) { return ""; }
		return toDecode.replaceAll("+", " ").replace(/(%[0-9a-fA-F]{2})+|%/g, encoded => {
			if(encoded === "%") { throw new Error("URLDecoder: Illegal hex characters in escape (%) pattern"); }
			return new TextDecoder().decode(Uint8Array.from(encoded.substring(1).split("%"), hex => parseInt(hex, 16)));
		});
	}
}
