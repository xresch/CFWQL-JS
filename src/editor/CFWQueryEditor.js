/**************************************************************************************************************
 * An editor for queries with an area for the results, see cfw_query_editor.js in the Java project.
 *
 *   const editor = CFWQuery.createEditor("#container", { query: "| source random", execute: true });
 *
 *   Ctrl + Space             content assist, with the description of the command, function or source
 *   Ctrl + Enter             execute
 *   Ctrl + Alt + Up/Down     duplicate the selected lines
 *   Alt + Up/Down            move the selected lines
 *   Tab / Shift + Tab        increase or decrease the indentation
 *   Esc, then Tab            leave the editor with the keyboard
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryAutocompleteHandler } from "../core/CFWQueryAutocompleteHandler.js";
import { CFWQueryRegistry } from "../core/CFWQueryRegistry.js";
import { CFWQueryRendering } from "../render/CFWQueryRendering.js";
import { HTMLSanitizer } from "../render/HTMLSanitizer.js";
import { $, Libraries } from "../render/Libraries.js";
import { ManualAccess } from "../render/ManualAccess.js";
import { Overlays } from "../render/Overlays.js";
import { RenderUtils } from "../render/RenderUtils.js";
import { CFWContextRequest } from "../runtime/cfw/CFWContextRequest.js";
import { toPlainValue } from "../runtime/gson/Gson.js";
import { CFWTimeframe } from "../runtime/ported/CFWTimeframe.js";
import { CFWQueryMode } from "./CFWQueryMode.js";
import { QueryHistory } from "./QueryHistory.js";
import { TimeframePicker } from "./TimeframePicker.js";

export class CFWQueryEditor {

	static idCounter = 0;

	/** parameter of an address that contains a query, see createLink() */
	static LINK_PARAMETER = "cfwquery";

	/** the query of the link that was used to open this website, or an empty string if there is none */
	static requestedQuery = RenderUtils.getParameter(globalThis.location?.href ?? "", CFWQueryEditor.LINK_PARAMETER);

	isExecuting = false;
	isDestroyed = false;

	/** true after Esc: the next Tab moves the focus out of the editor */
	isTabLeaving = false;

	/** the picker for the time frame, or null if the editor has none */
	timeframePicker = null;

	/** true if the user or the website has defined a time frame, otherwise the one of createQuery is used */
	isTimeframeDefined = false;

	/** true if another time frame was chosen while a query was running */
	isTimeframeOutdated = false;

	/** closes the results of the history, or null if there were none yet */
	closeHistoryResults = null;

	/** marks the place of the option resultElement while it is shown in fullscreen, otherwise null */
	resultPlace = null;

	/******************************************************************************************************
	 * @param container a DOM element, a jQuery object or a CSS selector. Its content is replaced.
	 * @param options all of them are optional:
	 *		query			the initial query
	 *		execute			set to true to execute the initial query immediately
	 *		data			the data for the source direct: an array, an object or a string
	 *		params			object with the parameters for the query
	 *		timeframe		the initial time frame, see CFWQuery.timeframe(). The default is the last hour
	 *		timeframePicker	set to false to hide the picker for the time frame. The time frame is then only
	 *						defined by the website, and the default are the last 30 minutes
	 *		history			set to false to hide the button "History", and to not save the executed queries in the
	 *						browser
	 *		resultElement	element for the results, the default is an area below the editor
	 *		onResult		function(result), called after every execution, but not for the results of the history
	 *		createQuery		function(queryString) that returns the CFWQuery to execute. Replaces data and
	 *						params, and is called for every execution. If it defines a time frame, this one is
	 *						used until another one is chosen
	 ******************************************************************************************************/
	constructor(container, options) {

		this.element = CFWQueryRendering.getElement(container);
		this.options = options;

		//--------------------------------
		// Libraries: show the message where the editor should be
		let CodeMirror;
		try {
			Libraries.require("jQuery", "The editor");
			CodeMirror = Libraries.require("CodeMirror", "The editor");
		}catch(e) {
			this.element.textContent = e.message;
			throw e;
		}

		RenderUtils.clear($(this.element));
		this.createElements();
		this.createCodeMirror(CodeMirror);

		if(ManualAccess.requestedPage !== null) { ManualAccess.editor ??= this; }

		// is defined by the website, it is not a query of the user that belongs to the history
		if(options.execute === true) { this.executeQuery(false); }
	}

	//#####################################################################################################
	// Public Methods
	//#####################################################################################################

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	getQuery() { return this.codeMirror.getValue(); }

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setQuery(query) {
		this.codeMirror.setValue(String(query ?? ""));
		this.hideHelp();
	}

	/******************************************************************************************************
	 * Change options, for example setOptions({ params: { min: 10 } }). See constructor.
	 * The changes are used for the next execution. The options query, execute, timeframePicker and
	 * history only have an effect when the editor is created.
	 ******************************************************************************************************/
	setOptions(options) {
		Object.assign(this.options, options);
		if("timeframe" in options && this.timeframePicker !== null) {
			this.isTimeframeDefined = (options.timeframe != null);
			this.timeframePicker.setValue(options.timeframe);
		}
	}

	/******************************************************************************************************
	 * Returns the chosen time frame, either { offset: "1-h" } or { earliest: ..., latest: ... }.
	 ******************************************************************************************************/
	getTimeframe() { return this.timeframePicker?.getValue() ?? CFWTimeframe.toSettings(this.options.timeframe); }

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	focus() { this.codeMirror.focus(); }

	/******************************************************************************************************
	 * Executes the query and shows the result. Does nothing if a query is running or if there is none.
	 * @return promise with the result, or with null if nothing was executed
	 ******************************************************************************************************/
	async execute() { return this.executeQuery(true); }

	/******************************************************************************************************
	 * @param isSaved true if the query should be added to the history
	 * @return see execute()
	 ******************************************************************************************************/
	async executeQuery(isSaved) {

		const queryString = this.getQuery();
		if(this.isExecuting || this.isDestroyed || queryString.trim() === "") { return null; }

		this.setExecuting(true);
		this.hideHelp();
		// before the execution: the query is not lost if the page is closed while it is running
		if(isSaved && this.hasHistory) { QueryHistory.add(queryString); }
		let loader = null;
		try {
			const query = this.options.createQuery(queryString);
			this.applyTimeframe(query);

			const target = CFWQueryRendering.getElement(this.options.resultElement ?? this.results);
			this.observeZoom(target);
			loader = RenderUtils.showLoader(target);
			const result = await query.executeAsync(target);
			this.options.onResult?.(result);
			return result;
		}finally {
			loader?.remove();
			this.setExecuting(false);
			if(this.isTimeframeOutdated) {
				this.isTimeframeOutdated = false;
				this.execute();
			}
		}
	}

	/******************************************************************************************************
	 * Shows the queries that have been executed in this browser, with buttons to execute and to edit them.
	 ******************************************************************************************************/
	openHistory() {
		this.hideHelp();
		const table = QueryHistory.createTable(query => this.showHistoryResults(query), query => {
			closeHistory();
			this.setQuery(query);
			this.codeMirror.execCommand("goDocEnd");
			this.focus();
		});
		const closeHistory = Overlays.showModal("Query History", table, () => this.closeHistoryResults?.());
	}

	/******************************************************************************************************
	 * Executes a query of the history and shows the results above the lower half of the page. The history stays
	 * open, and the editor and its results stay as they are.
	 ******************************************************************************************************/
	async showHistoryResults(queryString) {

		const results = $("<div>");
		this.closeHistoryResults?.();
		this.closeHistoryResults = Overlays.showLowerHalf("Results", results);
		const loader = RenderUtils.showLoader(results);

		const query = this.options.createQuery(queryString);
		this.applyTimeframe(query);
		const result = await query.executeAsync();
		if(loader[0].isConnected) { CFWQueryRendering.render(results, result, text => query.createQuery(text)); }
	}

	/******************************************************************************************************
	 * Copies a link to the clipboard that opens this page with the current query, see createLink().
	 ******************************************************************************************************/
	async copyLink() {
		const isCopied = await CFWQueryEditor.copyText(CFWQueryEditor.createLink(window.location.href, this.getQuery()));
		Overlays.showInfo(isCopied ? "Link Copied to Clipboard" : "The browser does not permit to copy the link");
	}

	/******************************************************************************************************
	 * Shows the editor and the results on the whole page: the editor is as high as its content, up to 66% of
	 * the height, and the results use the rest.
	 ******************************************************************************************************/
	toggleFullscreen(isFullscreen = !this.isFullscreen()) {
		this.root.toggleClass("cfwq-fullscreen", isFullscreen);
		this.fullscreenButton.attr("aria-pressed", String(isFullscreen));
		if(isFullscreen) { RenderUtils.setIcon(this.fullscreenButton, "fullscreen-exit", "Exit Fullscreen"); }
		else { RenderUtils.setIcon(this.fullscreenButton, "fullscreen", "Fullscreen"); }
		this.moveResultElement(isFullscreen);
		this.codeMirror.refresh();
		this.codeMirror.focus();
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	isFullscreen() { return this.root.hasClass("cfwq-fullscreen"); }

	/******************************************************************************************************
	 * The option resultElement can be anywhere on the page, and would be behind the editor. It is part of the
	 * editor while it is fullscreen, and is moved back to its place afterwards.
	 ******************************************************************************************************/
	moveResultElement(isFullscreen) {

		if(!isFullscreen) {
			this.resultPlace?.replaceWith(this.resultPlace.resultElement);
			this.resultPlace = null;
			return;
		}
		if(this.resultPlace !== null || this.options.resultElement == null) { return; }

		const element = CFWQueryRendering.getElement(this.options.resultElement);
		if(element.contains(this.root[0]) || this.root[0].contains(element)) { return; }
		this.resultPlace = document.createComment("results of the editor");
		this.resultPlace.resultElement = element;
		element.replaceWith(this.resultPlace);
		this.results.append(element);
	}

	/******************************************************************************************************
	 * Removes the editor and the results.
	 ******************************************************************************************************/
	destroy() {
		this.isDestroyed = true;
		// the result of a query that is still running is not shown anymore
		if(this.isExecuting) { CFWQueryRendering.reserve(this.options.resultElement ?? this.results); }
		this.codeMirror.closeHint?.();
		this.hideHelp();
		this.timeframePicker?.close();
		this.moveResultElement(false);
		RenderUtils.clear($(this.element));
	}

	/******************************************************************************************************
	 * Shows a query with colors in an element. Without CodeMirror it is shown without colors.
	 ******************************************************************************************************/
	static highlight(element, query) { CFWQueryMode.highlight(element, query, Libraries.get("CodeMirror")); }

	//#####################################################################################################
	// Create Editor
	//#####################################################################################################

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createElements() {

		const hintID = "cfwq-editor-hint-"+(++CFWQueryEditor.idCounter);

		this.executeButton = RenderUtils.createButton("Execute", () => this.execute()).addClass("cfwq-execute").attr("title", "Ctrl + Enter");
		this.fullscreenButton = RenderUtils.createIconButton("fullscreen", "Fullscreen", () => this.toggleFullscreen()).attr("aria-pressed", "false");
		const manualButton = RenderUtils.createIconButton("book", "Manual", () => this.openManual());
		const linkButton = RenderUtils.createIconButton("link", "Copy Link", () => this.copyLink());
		this.hasHistory = (this.options.history !== false);
		const historyButton = this.hasHistory ? RenderUtils.createIconButton("history", "History", () => this.openHistory()) : null;

		this.hint = $("<span>").addClass("cfwq-editor-hint").attr("id", hintID)
				.text("Ctrl+Space: content assist. Ctrl+Enter: execute. Ctrl+Alt+Up/Down: duplicate lines. Alt+Up/Down: move lines. Esc, then Tab: leave the editor.");

		this.field = $("<div>").addClass("cfwq-editor-field");
		this.help = $("<div>").addClass("cfwq-editor-help").attr("aria-live", "polite").hide();
		this.results = $("<div>").addClass("cfwq-editor-results")[0];

		// handles all buttons that are created by CFWQueryAutocompleteHelper.createManualButton()
		this.help.on("click keydown", ".cfwquery-manual-button", event => {
			if(event.type === "keydown" && event.key !== "Enter") { return; }
			this.openManual(event.currentTarget.dataset.manualType, event.currentTarget.dataset.manualName);
		});

		const menu = $("<div>").addClass("cfwq-editor-menu");
		if(this.options.timeframePicker !== false) {
			this.isTimeframeDefined = (this.options.timeframe != null);
			this.timeframePicker = new TimeframePicker(this.options.timeframe, () => this.onTimeframeChosen());
			menu.append(this.timeframePicker.element);
		}

		this.root = RenderUtils.createRoot().addClass("cfwq-editor").append(
			  menu.append(this.executeButton, this.fullscreenButton, historyButton, manualButton, linkButton)
			, this.field, this.help, this.hint, this.results);

		$(this.element).append(this.root);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createCodeMirror(CodeMirror) {

		CFWQueryMode.register(CodeMirror);
		const leaveEditor = CodeMirror.Pass;

		this.codeMirror = CodeMirror(this.field[0], {
			  value: String(this.options.query ?? "")
			, mode: CFWQueryMode.NAME
			// "cfwq" is for the list of suggestions, which has the colors of the page. The editor itself is always dark
			, theme: (RenderUtils.isDark() ? "cfwq cfwq-dark " : "cfwq ")+CFWQueryMode.THEME
			, lineNumbers: true
			, indentUnit: 4
			, tabSize: 4
			, indentWithTabs: true
			// new lines have the same indentation as the previous one
			, smartIndent: false
			, viewportMargin: Infinity
			, screenReaderLabel: "Query"
			, extraKeys: {
				  "Ctrl-Space": () => this.showSuggestions()
				, "Ctrl-Enter": () => { this.execute(); }
				, "Cmd-Enter": () => { this.execute(); }
				, "Ctrl-Alt-Up": () => this.duplicateLines("up")
				, "Ctrl-Alt-Down": () => this.duplicateLines("down")
				, "Alt-Up": () => this.moveLines("up")
				, "Alt-Down": () => this.moveLines("down")
				// would go back or forward in the history of the browser, and the changes would be lost
				, "Alt-Left": () => {}
				, "Alt-Right": () => {}
				, "Tab": () => {
					if(this.isTabLeaving) { return leaveEditor; }
					if(this.codeMirror.somethingSelected() && this.codeMirror.getSelection().includes("\n")) { this.codeMirror.execCommand("indentMore"); }
					else { this.codeMirror.replaceSelection("\t", "end"); }
				}
				, "Shift-Tab": () => {
					if(this.isTabLeaving) { return leaveEditor; }
					this.codeMirror.execCommand("indentLess");
				}
				, "Esc": () => {
					this.hideHelp();
					if(this.isFullscreen()) { this.toggleFullscreen(false); }
					this.isTabLeaving = true;
				}
			}
		});
		this.codeMirror.getInputField().setAttribute("aria-describedby", this.hint.attr("id"));

		this.codeMirror.on("keydown", (editor, event) => {
			if(!["Tab", "Escape", "Shift"].includes(event.key)) { this.isTabLeaving = false; }
		});
		this.codeMirror.on("blur", () => { this.isTabLeaving = false; });
		this.codeMirror.on("change", () => this.executeButton.addClass("cfwq-highlight"));

		// the size is wrong if the editor is created in an element that is not visible yet
		setTimeout(() => { if(!this.isDestroyed) { this.codeMirror.refresh(); } }, 0);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	setExecuting(isExecuting) {
		this.isExecuting = isExecuting;
		this.executeButton.prop("disabled", isExecuting).text(isExecuting ? "Executing..." : "Execute");
		// stays if the query was changed while it was running
		if(isExecuting) { this.executeButton.removeClass("cfwq-highlight"); }
		$(this.results).attr("aria-busy", String(isExecuting));
	}

	//#####################################################################################################
	// Time Frame
	//#####################################################################################################

	/******************************************************************************************************
	 * The query is executed again with the new time frame, like in the Java project.
	 ******************************************************************************************************/
	onTimeframeChosen() {
		this.isTimeframeDefined = true;
		if(this.isExecuting) { this.isTimeframeOutdated = true; }
		else { this.execute(); }
	}

	/******************************************************************************************************
	 * Sets the time frame of the picker for the query.
	 ******************************************************************************************************/
	applyTimeframe(query) {
		if(this.timeframePicker === null) { return; }

		// an own function createQuery can define the time frame, the picker has to show what is used
		if(!this.isTimeframeDefined) { this.timeframePicker.setValue(query.timeframeSettings); }
		query.timeframe(this.timeframePicker.getValue());
	}

	/******************************************************************************************************
	 * Charts with zoomrefresh=true: zooming chooses the visible time and executes the query again.
	 ******************************************************************************************************/
	observeZoom(target) {
		if(this.timeframePicker === null) { return; }

		// if multiple editors share an element, it contains the result of the last one that has been executed
		$(CFWQueryRendering.getElement(target)).off("cfwquery:zoom.cfwqEditor").on("cfwquery:zoom.cfwqEditor", event => {
			const { earliest, latest } = event.originalEvent?.detail ?? {};
			if(this.isDestroyed || !Number.isFinite(earliest) || !Number.isFinite(latest)) { return; }
			this.timeframePicker.choose({ earliest: Math.floor(earliest), latest: Math.floor(latest) });
		});
	}

	//#####################################################################################################
	// Links to Queries
	//#####################################################################################################

	/******************************************************************************************************
	 * Returns a link that opens a page with a query in the first editor: ?cfwquery={query}
	 *
	 * @param address of the page, other parameters are kept
	 ******************************************************************************************************/
	static createLink(address, query) {
		// also encodes signs like ")", programs often do not recognize them as a part of a link
		const encoded = new URLSearchParams({ q: query }).toString().substring("q=".length);
		return RenderUtils.setParameter(address, CFWQueryEditor.LINK_PARAMETER, (query === "") ? null : encoded);
	}

	/******************************************************************************************************
	 * Returns the query of the link for the first call, and an empty string for all others.
	 ******************************************************************************************************/
	static takeRequestedQuery() {
		const query = CFWQueryEditor.requestedQuery;
		CFWQueryEditor.requestedQuery = "";
		return query;
	}

	/******************************************************************************************************
	 * Copies a text to the clipboard.
	 * @return promise with true, or with false if the browser does not permit it
	 ******************************************************************************************************/
	static async copyText(text) {
		try {
			await navigator.clipboard.writeText(text);
			return true;
		}catch { /* only exists for https and localhost, try the old way */ }

		const previousFocus = document.activeElement;
		const field = document.createElement("textarea");
		field.value = text;
		field.style.cssText = "position: fixed; top: 0; opacity: 0;";
		document.body.append(field);
		field.focus();
		field.select();
		try { return document.execCommand("copy"); }
		catch { return false; }
		finally {
			field.remove();
			previousFocus?.focus?.();
		}
	}

	//#####################################################################################################
	// Edit Lines
	//#####################################################################################################

	/******************************************************************************************************
	 * Returns the first and the last line of the selection. A line is not included if the selection ends
	 * before its first character.
	 ******************************************************************************************************/
	getSelectedLines() {
		const from = this.codeMirror.getCursor("from");
		const to = this.codeMirror.getCursor("to");
		return { from, to, first: from.line, last: (to.ch === 0 && to.line > from.line) ? to.line - 1 : to.line };
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	duplicateLines(direction) {
		const { from, to, first, last } = this.getSelectedLines();
		const text = this.codeMirror.getRange({ line: first, ch: 0 }, { line: last });

		this.codeMirror.operation(() => {
			this.codeMirror.replaceRange(text+"\n", { line: first, ch: 0 });

			// the copy above or below is selected
			const offset = (direction === "down") ? last - first + 1 : 0;
			this.codeMirror.setSelection({ line: from.line + offset, ch: from.ch }, { line: to.line + offset, ch: to.ch });
		});
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	moveLines(direction) {
		const { from, to, first, last } = this.getSelectedLines();
		const isUp = (direction === "up");
		if(isUp ? first === 0 : last === this.codeMirror.lastLine()) { return; }

		const text = this.codeMirror.getRange({ line: first, ch: 0 }, { line: last });
		const neighbour = this.codeMirror.getLine(isUp ? first - 1 : last + 1);

		this.codeMirror.operation(() => {
			if(isUp) { this.codeMirror.replaceRange(text+"\n"+neighbour, { line: first - 1, ch: 0 }, { line: last }); }
			else { this.codeMirror.replaceRange(neighbour+"\n"+text, { line: first, ch: 0 }, { line: last + 1 }); }

			const offset = isUp ? -1 : 1;
			this.codeMirror.setSelection({ line: from.line + offset, ch: from.ch }, { line: to.line + offset, ch: to.ch });
		});
	}

	//#####################################################################################################
	// Content Assist
	//#####################################################################################################

	/******************************************************************************************************
	 * Returns the suggestions for a position. Never throws an error, whatever has been entered.
	 * @return object: { items: [ { value, label, description, method } ], description: HTML or null }
	 ******************************************************************************************************/
	static getSuggestions(query, cursorPosition) {
		return CFWContextRequest.runWith(new CFWContextRequest(), () => {
			try {
				const result = toPlainValue(new CFWQueryAutocompleteHandler().getAutocompleteData(null, query, cursorPosition).toJson());
				return { items: (result.lists ?? []).flatMap(list => list.items ?? []), description: result.description ?? null };
			}catch {
				// incomplete input, for example a quote that is not closed yet
				return { items: [], description: null };
			}
		});
	}

	/******************************************************************************************************
	 * Replaces the part of the query that has already been entered.
	 * @return object: { from, to, text }, from and to are positions in the query
	 ******************************************************************************************************/
	static getReplacement(query, cursorPosition, item) {
		const value = String(item.value ?? "");
		const method = String(item.method ?? "");
		const prefix = "replacebeforecursor:";

		if(method.startsWith(prefix)) {
			const index = query.substring(0, cursorPosition).lastIndexOf(method.substring(prefix.length));
			return { from: (index === -1) ? cursorPosition : index, to: cursorPosition, text: value };
		}
		return { from: cursorPosition, to: cursorPosition, text: value };
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	showSuggestions() {

		if(typeof this.codeMirror.showHint !== "function") {
			this.showHelp($("<span>").text("The list of suggestions needs the addon show-hint of CodeMirror. Add it to the page: "
					+"https://cdn.jsdelivr.net/npm/codemirror@5.65.18/addon/hint/show-hint.js"));
			return;
		}

		this.codeMirror.showHint({
			  completeSingle: false
			, hint: () => this.createHints()
		});
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createHints() {

		const editor = this.codeMirror;
		const cursor = editor.getCursor();
		const query = editor.getValue();
		const position = editor.indexFromPos(cursor);
		const { items, description } = CFWQueryEditor.getSuggestions(query, position);

		// before the list is created, which uses the position of the cursor
		if(items.length > 0 || description !== null) { this.scrollAboveHelp(); }

		if(description !== null) { this.showHelp($("<div>").append(HTMLSanitizer.toFragment(description))); }
		else { this.hideHelp(); }

		const list = items.map(item => {
			const replacement = CFWQueryEditor.getReplacement(query, position, item);
			return {
				  text: replacement.text
				, item: item
				, hint: () => editor.replaceRange(replacement.text, editor.posFromIndex(replacement.from), editor.posFromIndex(replacement.to), "complete")
				// always as text: suggestions can contain names of fields and files
				, render: element => {
					$(element).append($("<b>").text(String(item.label ?? item.value)), $("<span>").text(RenderUtils.isNullOrEmpty(item.description) ? "" : String(item.description)));
				}
			};
		});

		const result = { list, from: cursor, to: cursor };
		Libraries.get("CodeMirror").on(result, "select", completion => this.showItemHelp(completion.item, query.substring(0, position), description));
		Libraries.get("CodeMirror").on(result, "pick", () => this.hideHelp());
		return result;
	}

	/******************************************************************************************************
	 * Shows the description of the selected suggestion, and a button for its manual page.
	 ******************************************************************************************************/
	showItemHelp(item, queryBeforeCursor, description) {

		const name = String(item.label ?? "").replace(/\(\)$/, "").trim();
		let type = null;
		if(String(item.label).endsWith("()") && CFWQueryRegistry.functionExists(name)) { type = "FUNCTION"; }
		else if(/(^|[|;])\s*(source|src)\s+[\w-]*$/i.test(queryBeforeCursor) && CFWQueryRegistry.sourceExists(name)) { type = "SOURCE"; }
		else if(/(^|[|;])\s*[\w-]*$/.test(queryBeforeCursor) && CFWQueryRegistry.commandExists(name)) { type = "COMMAND"; }

		// parameters and examples do not have an own page, keep the help of the command
		if(type === null) { return; }

		const content = $("<div>").append(
			  RenderUtils.createButton("Manual: "+name, () => this.openManual(type, name))
			, document.createTextNode(" "+String(item.description ?? "")));
		if(description !== null) { content.append($("<hr>"), HTMLSanitizer.toFragment(description)); }
		this.showHelp(content);
	}

	/******************************************************************************************************
	 * Shows the help above the lower half of the page. It is closed by a click outside of it, by Escape, and
	 * when something else is shown: the result of a query or the manual.
	 ******************************************************************************************************/
	showHelp(content) {
		this.help.empty().append(content).show();
		this.help.find(".cfwquery-manual-button").attr({ role: "button", tabindex: "0" });
		// a click must not close the suggestions before it is handled
		this.help.off("mousedown").on("mousedown", event => event.preventDefault());

		// on the window, to be called before all other handlers. Adding the same function again has no effect
		window.addEventListener("click", this.onHelpEvent, true);
		window.addEventListener("keydown", this.onHelpEvent, true);
	}

	/******************************************************************************************************
	 * Scrolls the page as far as needed, so that the line of the cursor is not covered by the help. Fullscreen
	 * cannot be scrolled, there the editor is always at the top.
	 ******************************************************************************************************/
	scrollAboveHelp() {
		if(this.isFullscreen()) { return; }
		const hidden = this.codeMirror.cursorCoords(null, "window").bottom + 30 - window.innerHeight / 2;
		if(hidden > 0) { window.scrollBy({ top: hidden, behavior: "instant" }); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	hideHelp() {
		window.removeEventListener("click", this.onHelpEvent, true);
		window.removeEventListener("keydown", this.onHelpEvent, true);

		// the focus would be lost with the button that has it
		const hasFocus = this.help[0].contains(document.activeElement);
		this.help.empty().hide();
		if(hasFocus && !this.isDestroyed) { this.codeMirror.focus(); }
	}

	/******************************************************************************************************
	 * Handles all clicks and keys of the page while the help is visible.
	 ******************************************************************************************************/
	onHelpEvent = event => {

		const suggestions = document.querySelector(".CodeMirror-hints");
		if(event.type === "click") {
			if(!this.help[0].contains(event.target) && !suggestions?.contains(event.target)) { this.hideHelp(); }
			return;
		}

		if(event.key !== "Escape") { return; }
		this.hideHelp();
		// closes the suggestions too, but neither leaves the fullscreen nor closes a window around the editor
		if(suggestions === null) {
			event.stopPropagation();
			event.preventDefault();
			this.isTabLeaving = true;
		}
	};

	/******************************************************************************************************
	 * Shows the manual in a window, the examples can be tried in this editor. If the manual is not loaded, the
	 * same page is opened on the website of the project in a new tab.
	 * @param type (optional) type of the page to start with, like "COMMAND"
	 * @param name (optional) name of the page to start with, like "sort"
	 ******************************************************************************************************/
	openManual(type = null, name = null) {
		this.hideHelp();
		ManualAccess.open(type, name, query => { this.setQuery(query); this.execute(); });
	}
}

//--------------------------------------------------
// Queries of buttons are shown with an editor, if the website has loaded CodeMirror
const showQueryWithoutEditor = CFWQueryRendering.showQuery;
CFWQueryRendering.showQuery = (element, queryString, createQuery) => {
	if(Libraries.get("CodeMirror") === null) { showQueryWithoutEditor(element, queryString, createQuery); return; }

	// starts with the time frame of the query that has created the button, see CFWQuery.timeframe() for the default
	const { timeframeSettings } = createQuery(queryString);
	const timeframe = (Object.keys(timeframeSettings).length > 0) ? timeframeSettings : { offset: "30-m" };
	new CFWQueryEditor(element, { query: queryString, createQuery, timeframe, execute: true });
};
