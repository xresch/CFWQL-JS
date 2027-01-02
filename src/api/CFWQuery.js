/**************************************************************************************************************
 * The public class of this library, executes queries in the browser:
 *
 *   const result = new CFWQuery("| source direct | filter VALUE > param('min') | display as=table")
 *			.data([ {"NAME": "Juno", "VALUE": 29}, {"NAME": "Pan", "VALUE": 68} ])
 *			.param("min", 30)
 *			.execute("#target");
 *
 * execute() replaces the method executeQuery() of ServletQuery in the Java project and returns the same JSON
 * structure. The port of the Java class CFWQuery is CFWInternalQuery, and is not needed to use this library.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryExecutor } from "../core/CFWQueryExecutor.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { CFWQueryEditor } from "../editor/CFWQueryEditor.js";
import { Steps } from "../pipeline/Steps.js";
import { CFWQueryRendering } from "../render/CFWQueryRendering.js";
import { Libraries } from "../render/Libraries.js";
import { ManualAccess } from "../render/ManualAccess.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWConfig } from "../runtime/cfw/CFWConfig.js";
import { CFWContextRequest } from "../runtime/cfw/CFWContextRequest.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { CFWServerData } from "../runtime/cfw/CFWServerData.js";
import { fromPlainValue, JsonObject, toPlainValue } from "../runtime/gson/Gson.js";
import { ZoneId } from "../runtime/java/JavaTime.js";
import { CFWTimeframe } from "../runtime/ported/CFWTimeframe.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class CFWQuery {

	queryString = "";
	directData = null;
	parameters = {};
	timeframeSettings = {};

	/******************************************************************************************************
	 * @param query the query as a string, or an object: { queryString: "| source random" }
	 ******************************************************************************************************/
	constructor(query) {
		const queryString = (query !== null && typeof query === "object") ? query.queryString : query;
		if(typeof queryString !== "string") { throw new TypeError("CFWQuery: the query has to be a string."); }

		this.queryString = queryString;
	}

	/******************************************************************************************************
	 * Set the data for the source direct.
	 * The data is copied when the query is executed, the original is never changed.
	 *
	 * @param data an array of objects, a single object, or a string with a text like CSV, JSON or XML. The
	 *        parameter "as" of the source defines how a string is parsed, by default this is determined
	 *        automatically.
	 ******************************************************************************************************/
	data(data) {
		this.directData = data;
		return this;
	}

	/******************************************************************************************************
	 * Set the value of a parameter. It can be read in the query with param('key'), and is also inserted
	 * for every placeholder $key$.
	 ******************************************************************************************************/
	param(key, value) {
		this.parameters[key] = value;
		return this;
	}

	/******************************************************************************************************
	 * Set multiple parameters at once.
	 *
	 * @param parameters an object like { key: value, anotherKey: anotherValue }
	 ******************************************************************************************************/
	params(parameters) {
		for(const [key, value] of Object.entries(parameters)) { this.param(key, value); }
		return this;
	}

	/******************************************************************************************************
	 * Set the time frame, used by functions like earliest() and latest(), by sources that filter by time and
	 * for the placeholders $earliest$ and $latest$. The default are the last 30 minutes.
	 *
	 *   .timeframe(earliestMillis, latestMillis)	milliseconds since epoch
	 *   .timeframe(earliestDate, latestDate)		objects of Date, or of Moment.js
	 *   .timeframe(timeframe)						an instance of CFWQuery.CFWTimeframe. Later changes of the
	 *												instance do not change the query
	 *   .timeframe(settings)						object with one of the following:
	 *			{ offset: "2-h" }					the last 2 hours. Units: s, m, h, d, M, y
	 *			{ earliest: ..., latest: ... }		same types as above
	 *		and optional:
	 *			{ clientTimezoneOffset: -60 }		as returned by new Date().getTimezoneOffset(), if the time should
	 *												not be formatted in the time zone of the browser
	 *
	 * If only one of both times is defined: latest is now, earliest is 30 minutes before latest.
	 * Values that are not valid are reported in the result of the query.
	 ******************************************************************************************************/
	timeframe(timeframe, latest = null) {

		const isTime = (typeof timeframe?.valueOf?.() === "number");

		if(isTime || latest !== null) {
			this.timeframeSettings = {};
			if(timeframe != null) { this.timeframeSettings.earliest = timeframe; }
			if(latest !== null) { this.timeframeSettings.latest = latest; }
			return this;
		}

		if(timeframe != null && typeof timeframe !== "object") {
			throw new TypeError("CFWQuery: the time frame has to be defined with two times, an object like { offset: '2-h' } or a CFWTimeframe.");
		}
		this.timeframeSettings = CFWTimeframe.toSettings(timeframe);
		return this;
	}

	/******************************************************************************************************
	 * Executes the query and returns the result:
	 *
	 *	{ "success": true, "messages": [ {"type": "INFO", "message": "..."} ], "payload": [ ...one for every query... ] }
	 *
	 * Problems with the query never throw an exception, they are added to the messages. "success" is false if
	 * the query could not be parsed.
	 *
	 * The page does not react until the query is finished, use executeAsync() to avoid this.
	 *
	 * @param targetElement (optional) shows the result in this element: a DOM element, a jQuery object or a
	 *        CSS selector
	 ******************************************************************************************************/
	execute(targetElement) {

		// throws an error before anything is executed if the element does not exist
		const hasTarget = (targetElement !== null && targetElement !== undefined);
		if(hasTarget) { CFWQueryRendering.getElement(targetElement); }

		const context = new CFWContextRequest();
		const result = Steps.execute(this.createResult(context), context);
		if(hasTarget) { CFWQueryRendering.render(targetElement, result, queryString => this.createQuery(queryString)); }

		return result;
	}

	/******************************************************************************************************
	 * Same as execute(), but returns a promise. The page still reacts while the query is running, or while it
	 * waits for a web server.
	 *
	 * If something newer has been shown in the element in the meantime, it is not replaced: the last call wins.
	 ******************************************************************************************************/
	async executeAsync(targetElement) {

		const hasTarget = (targetElement !== null && targetElement !== undefined);
		const isLatest = hasTarget ? CFWQueryRendering.reserve(targetElement) : () => false;

		await new Promise(resolve => setTimeout(resolve, 0));

		const context = new CFWContextRequest();
		const result = await Steps.executeAsync(this.createResult(context), context);
		if(isLatest()) { CFWQueryRendering.render(targetElement, result, queryString => this.createQuery(queryString)); }

		return result;
	}

	/******************************************************************************************************
	 * Shows a result of execute(). Everything that was in the element is replaced.
	 *
	 * The result can also come from somewhere else, for example from the server of the Java project. Values
	 * are always shown as text, so a result cannot execute code in the page.
	 *
	 * @param targetElement a DOM element, a jQuery object or a CSS selector
	 * @param result object like { success, messages, payload }
	 ******************************************************************************************************/
	static render(targetElement, result) {
		CFWQueryRendering.render(targetElement, result, queryString => new CFWQuery(queryString));
	}

	/******************************************************************************************************
	 * Places an editor and an area for the results in an element. See CFWQueryEditor for all options and for
	 * the methods of the returned object.
	 *
	 *   CFWQuery.createEditor("#container", { query: "| source random", execute: true });
	 *
	 * If the page was opened with a link to a query (?cfwquery=...), then the first editor contains this query
	 * instead of the one in the options. It is not executed until the user does it: a link can come from anybody,
	 * and a query can read the data of the website and send requests to other servers.
	 ******************************************************************************************************/
	static createEditor(container, options = {}) {
		const settings = { ...options };
		settings.createQuery ??= queryString => {
			const query = new CFWQuery(queryString).params(settings.params ?? {});
			if(settings.data !== undefined) { query.data(settings.data); }
			if(settings.timeframe !== undefined) { query.timeframe(settings.timeframe); }
			return query;
		};

		const linkedQuery = CFWQueryEditor.takeRequestedQuery();
		if(linkedQuery === "") { return new CFWQueryEditor(container, settings); }

		const editor = new CFWQueryEditor(container, { ...settings, execute: false });
		editor.setQuery(linkedQuery);
		return editor;
	}

	/******************************************************************************************************
	 * Shows the manual of the query language in an element: a list of all pages, a search field and the
	 * selected page. Needs the file cfwquery-manual.js. The only library it needs is jQuery, with CodeMirror
	 * the examples have colors.
	 *
	 *   CFWQuery.renderManual("#manual");
	 *
	 * @param container a DOM element, a jQuery object or a CSS selector. Its content is replaced.
	 * @param options all of them are optional:
	 *		onTry		function(query), adds a button "Try it" to every example
	 *		type, name	the page to start with, for example { type: "COMMAND", name: "sort" }. The types are
	 *					"GENERAL", "SOURCE", "COMMAND" and "FUNCTION". If the website was opened with a link to
	 *					a page of the manual (?cfwqueryPage=command|sort), then this page is used instead
	 ******************************************************************************************************/
	static renderManual(container, options = {}) {
		const element = CFWQueryRendering.getElement(container);
		let manual;
		try {
			manual = ManualAccess.require();
		}catch(e) {
			// show the message where the manual should be
			element.textContent = e.message;
			throw e;
		}
		const { type = null, name = null } = ManualAccess.takeRequestedPage(element) ?? options;
		manual.render(element, options.onTry ?? null, type, name);
	}

	/******************************************************************************************************
	 * Shows the same manual in a window above the page, for example for a button. The window is also closed
	 * when the user tries an example. If the file cfwquery-manual.js is not loaded, the same page
	 * is opened on the website of the project in a new tab instead.
	 *
	 * @param options see renderManual()
	 * @return function that closes the window
	 ******************************************************************************************************/
	static openManual(options = {}) {
		return ManualAccess.open(options.type ?? null, options.name ?? null, options.onTry ?? null);
	}

	/******************************************************************************************************
	 * Executes the query and returns the result, for the class Steps.
	 * @param context a new CFWContextRequest that is active while the query is running
	 ******************************************************************************************************/
	*createResult(context) {

		let isSuccess = false;
		let payload = [];

		try {
			//---------------------------------
			// Data and Parameters
			if(this.directData != null) { context.directData = fromPlainValue(this.directData); }

			const parameters = fromPlainValue(this.parameters);
			const timeframe = this.createTimeframe();

			//---------------------------------
			// Execute
			const query = CFW.Time.replaceTimeframePlaceholders(this.queryString
										, timeframe.getEarliest()
										, timeframe.getLatest()
										, timeframe.getClientTimezoneOffset());

			const executor = new CFWQueryExecutor();
			const resultList = yield* executor.executeSteps(query, timeframe, parameters);

			isSuccess = !executor.hasParseError();
			payload = toPlainValue(resultList.toJson());
		}catch(e) {
			isSuccess = false;
			new CFWLog(CFWQueryExecutor.logger).severe(e.message, e);
		}

		return {
			  "success": isSuccess
			, "messages": toPlainValue(CFWContextRequest.getAlertsAsJSONArray())
			, "payload": payload
		};
	}

	/******************************************************************************************************
	 * Returns a new query with the same data, parameters and time frame.
	 ******************************************************************************************************/
	createQuery(queryString) {
		const query = new CFWQuery(queryString);
		query.directData = this.directData;
		query.parameters = { ...this.parameters };
		query.timeframeSettings = this.timeframeSettings;
		return query;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createTimeframe() {

		const { offset, earliest, latest, clientTimezoneOffset } = this.timeframeSettings;

		const settings = new JsonObject();
		if(clientTimezoneOffset != null) { settings.addProperty(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET, clientTimezoneOffset); }

		if(offset != null) {
			if(!/^\d+-\S+$/.test(offset)) { throw new Error("The offset of the time frame has to look like '30-m', but it is '"+offset+"'."); }
			settings.addProperty(CFWTimeframe.MEMBER_OFFSET, offset);
		}else if(earliest != null || latest != null) {
			const latestMillis = CFWQuery.toMillis(latest ?? Date.now());
			settings.addProperty(CFWTimeframe.MEMBER_LATEST, latestMillis);
			settings.addProperty(CFWTimeframe.MEMBER_EARLIEST, (earliest != null) ? CFWQuery.toMillis(earliest) : XRTimeUnit.m.offset(latestMillis, -30));
		}else {
			settings.addProperty(CFWTimeframe.MEMBER_OFFSET, "30-m");
		}

		return new CFWTimeframe(settings.toString());
	}

	/******************************************************************************************************
	 * Returns the milliseconds of a number, a Date or an object of Moment.js.
	 ******************************************************************************************************/
	static toMillis(time) {
		const millis = time.valueOf?.();
		if(!Number.isFinite(millis)) { throw new Error("The time frame needs a Date or a number with milliseconds, but got '"+time+"'."); }
		return Math.trunc(millis);
	}

	//#####################################################################################################
	// Settings
	//#####################################################################################################

	/******************************************************************************************************
	 * Provide data a browser does not have: files, credentials, users, stored queries. See CFWServerData.
	 ******************************************************************************************************/
	static setHooks(hooks) { CFWServerData.setHooks(hooks); }

	/******************************************************************************************************
	 * Set external libraries that are not available as global variables, for example if the website uses a
	 * bundler: CFWQuery.setLibraries({ jQuery, moment, Chart, CodeMirror }). See Libraries.
	 ******************************************************************************************************/
	static setLibraries(libraries) { Libraries.setLibraries(libraries); }

	/******************************************************************************************************
	 * Change a limit, for example CFWQuery.setConfig("Fetch Limit Default", 1000). See CFWConfig.
	 ******************************************************************************************************/
	static setConfig(name, value) { CFWConfig.setValue(name, value); }

	/******************************************************************************************************
	 * Set the time zone in which functions like timeround() and timetruncate() calculate. The default is UTC,
	 * like in the Java project.
	 *
	 * This has no effect on functions that format the time, like timeformat(): they use the time zone of the
	 * browser, or UTC if their parameter useUTC is true.
	 *
	 * @param timezone "UTC", "local" for the time zone of the browser, or a name like "Europe/Zurich"
	 ******************************************************************************************************/
	static setTimezone(timezone) { ZoneId.setSystemDefault(timezone); }

	/******************************************************************************************************
	 * Write everything that happens to the console of the browser, including the exceptions.
	 ******************************************************************************************************/
	static enableConsole(isEnabled = true) { CFWLog.isConsoleEnabled = isEnabled; }
}

new FeatureQuery().register();
