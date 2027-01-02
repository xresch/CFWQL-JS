/**************************************************************************************************************
 * The last queries that have been executed in an editor. The Java project stores them in the database, here they
 * are in the localStorage of the browser: they stay there until the user deletes the data of the website, and
 * are shared by all editors and pages of the same domain.
 *
 * A query that is executed again is moved to the top, it is not listed twice.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWFormat } from "../render/CFWFormat.js";
import { $, Libraries } from "../render/Libraries.js";
import { RenderDefinition } from "../render/RenderDefinition.js";
import { RendererRegistry } from "../render/RendererRegistry.js";
import { RenderUtils } from "../render/RenderUtils.js";
import { CFWQueryMode } from "./CFWQueryMode.js";

export class QueryHistory {

	static STORAGE_KEY = "cfwquery-history";

	static MAX_QUERIES = 500;

	/** The browser has about 5 million characters for the whole domain, the website needs some of them too. */
	static MAX_CHARACTERS = 2_000_000;

	static WARNING = "The history is only stored in the cache of this browser. It will be lost when the browser cache is cleared."
			+" Keep important queries saved in another place.";

	/******************************************************************************************************
	 * Returns the queries as { time, query }, the latest one first. Returns null if the browser does not permit
	 * to save something. The content could have been changed by others, everything unknown is ignored.
	 ******************************************************************************************************/
	static load() {
		let text;
		try { text = window.localStorage.getItem(QueryHistory.STORAGE_KEY); }
		catch { return null; }

		try {
			const entries = JSON.parse(text ?? "[]");
			return Array.isArray(entries) ? entries.filter(entry => typeof entry?.query === "string" && Number.isFinite(entry.time)) : [];
		}catch {
			return [];
		}
	}

	/******************************************************************************************************
	 * Adds a query. The saved queries are always read again, other tabs of the browser could have added some.
	 ******************************************************************************************************/
	static add(query) {

		const saved = QueryHistory.load();
		if(saved === null) { return; }

		let entries = [{ time: Date.now(), query }, ...saved.filter(entry => entry.query !== query)].slice(0, QueryHistory.MAX_QUERIES);
		while(entries.length > 0) {
			const text = JSON.stringify(entries);
			if(text.length <= QueryHistory.MAX_CHARACTERS) {
				try {
					window.localStorage.setItem(QueryHistory.STORAGE_KEY, text);
					return;
				}catch { /* there is not enough space */ }
			}
			// without the oldest ones. If there is no space at all, the saved queries stay as they are
			entries = entries.slice(0, Math.floor(entries.length * 0.9));
		}
	}

	/******************************************************************************************************
	 * Creates the table with all queries, and a warning above it that they are not stored permanently.
	 * @param onExecute function(query) for the button "Execute"
	 * @param onEdit function(query) for the button "Edit"
	 ******************************************************************************************************/
	static createTable(onExecute, onEdit) {

		const entries = QueryHistory.load();
		if(entries === null) { return $("<p>").text("The browser does not permit this page to save the history."); }
		if(entries.length === 0) { return $("<p>").text("No query has been executed yet."); }

		const createAction = (label, onClick) => record => RenderUtils.createButton(label, () => onClick(record.Query));

		const warning = $("<div>").addClass("cfwq-message cfwq-message-warning cfwq-history-warning").attr("role", "note").text(QueryHistory.WARNING);

		const table = RendererRegistry.get("dataviewer").render(new RenderDefinition({
			// the time as text, so that the filter finds what is shown
			  data: entries.map(({ time, query }) => ({ Time: CFWFormat.epochToTimestamp(time), Query: query }))
			, visiblefields: ["Time", "Query", "Execute", "Edit"]
			, customizers: {
				  Time: (record, value) => $("<span>").addClass("cfwq-history-time").text(value)
				, Query: (record, value) => {
					const code = $("<pre>").addClass("cfwq-history-query");
					CFWQueryMode.highlight(code[0], value, Libraries.get("CodeMirror"));
					return code;
				}
				, Execute: createAction("Execute", onExecute)
				, Edit: createAction("Edit", onEdit)
			}
		}));

		return [warning, table];
	}
}
