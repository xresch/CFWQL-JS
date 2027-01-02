/**************************************************************************************************************
 * Displays the results of queries, see cfw_query_rendering.js in the Java project.
 *
 * Everything that comes out of a query is added to the page as text. There is no way to create HTML with a
 * query, and links can only have harmless addresses.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { FieldFormatters } from "./FieldFormatters.js";
import { $, Libraries, MissingLibraryError } from "./Libraries.js";
import { Overlays } from "./Overlays.js";
import { RenderDefinition } from "./RenderDefinition.js";
import { RendererRegistry } from "./RendererRegistry.js";
import { RenderUtils } from "./RenderUtils.js";

//--------------------------------------------------
// Every renderer registers itself
import "./renderers/RendererTable.js";
import "./renderers/RendererPanels.js";
import "./renderers/RendererProperties.js";
import "./renderers/RendererCards.js";
import "./renderers/RendererTiles.js";
import "./renderers/RendererStatus.js";
import "./renderers/RendererTitle.js";
import "./renderers/RendererText.js";
import "./renderers/RendererChart.js";
import "./renderers/RendererDataviewer.js";

const isNullOrEmpty = RenderUtils.isNullOrEmpty;
const toArray = value => isNullOrEmpty(value) ? [] : Array.isArray(value) ? value : [value];

export class CFWQueryRendering {

	/** element >> number of the last call that wants to show something in it */
	static tickets = new WeakMap();

	/******************************************************************************************************
	 * Returns the DOM element for an element, a jQuery object or a CSS selector.
	 ******************************************************************************************************/
	static getElement(target) {

		let element = target;
		if(typeof target === "string") { element = document.querySelector(target); }
		else if(target !== null && target !== undefined && target.jquery !== undefined) { element = target[0]; }

		if(element === null || element === undefined || element.nodeType !== 1) {
			throw new TypeError("CFWQuery: the element for the result does not exist"
					+((typeof target === "string") ? ": "+target : "")+". Use a DOM element, a jQuery object or a CSS selector.");
		}
		return element;
	}

	/******************************************************************************************************
	 * Reserves an element for a result that is not available yet.
	 * @return function that returns true as long as nothing newer has been rendered or reserved
	 ******************************************************************************************************/
	static reserve(target) {
		const element = CFWQueryRendering.getElement(target);
		const ticket = (CFWQueryRendering.tickets.get(element) ?? 0) + 1;
		CFWQueryRendering.tickets.set(element, ticket);
		return () => CFWQueryRendering.tickets.get(element) === ticket;
	}

	/******************************************************************************************************
	 * Shows a result in the element, replaces everything that was in it.
	 *
	 * @param target a DOM element, a jQuery object or a CSS selector
	 * @param result as returned by CFWQuery.execute()
	 * @param createQuery function that creates a query for buttons that execute another one
	 ******************************************************************************************************/
	static render(target, result, createQuery) {

		const element = CFWQueryRendering.getElement(target);
		CFWQueryRendering.reserve(element);

		//---------------------------------
		// Without jQuery, only a message is possible
		if(Libraries.get("jQuery") === null) {
			element.textContent = new MissingLibraryError("jQuery", "Displaying results").message;
			return;
		}

		//---------------------------------
		// Prepare Element
		Overlays.hidePopover();
		RenderUtils.clear($(element));

		const root = RenderUtils.createRoot().addClass("cfwq-results");
		root.toggleClass("cfwq-has-height", CFWQueryRendering.hasFixedHeight(element));
		element.append(root[0]);

		//---------------------------------
		// Messages
		for(const message of toArray(result?.messages)) {
			root.append(RenderUtils.createMessage(message?.type ?? "INFO", message?.message ?? RenderUtils.toText(message)));
		}

		//---------------------------------
		// Results. If the query could not be parsed, the result is a table with debug information
		const payload = toArray(result?.payload);
		const hasResults = payload.length > 0 && payload.every(entry => Array.isArray(entry?.records));
		if(result?.success === true || hasResults) {
			CFWQueryRendering.renderAllQueryResults(root, payload, CFWQueryRendering.createOptions(createQuery));
		}else {
			if(toArray(result?.messages).length === 0) { root.append(RenderUtils.createMessage("ERROR", "The query could not be executed.")); }
			if(payload.length > 0) {
				root.append($("<details>").append(
					  $("<summary>").text("Debug Information")
					, $("<pre>").addClass("cfwq-pre").text(JSON.stringify(payload, null, 2))));
			}
		}

		// at the end, because the results can contain messages too
		RenderUtils.addRemoveAll(root);
	}

	/******************************************************************************************************
	 * Returns true if the website defines how much space there is for the results. An empty element that gets
	 * higher with its content only has a minimal height, for example the area below the editor. The results
	 * use their default height in this case, otherwise charts would be as small as the empty element.
	 *
	 * @param element has to be empty
	 ******************************************************************************************************/
	static hasFixedHeight(element) {
		const height = element.clientHeight;
		if(height < 60) { return false; }

		// has a fixed height in fullscreen, but it is scrolled and the results are as high as without fullscreen
		if(element.classList.contains("cfwq-editor-results")) { return false; }

		const probe = $("<div>").css({ flex: "none", width: "1px", height: (height + 1000)+"px" });
		element.append(probe[0]);
		const isFixed = (element.clientHeight <= height + 1);
		probe.remove();
		return isFixed;
	}

	/******************************************************************************************************
	 * The options are available for all renderers and formatters.
	 ******************************************************************************************************/
	static createOptions(createQuery) {
		return {
			  renderQueryResult: CFWQueryRendering.renderQueryResult
			, openQuery: (title, queryString) => CFWQueryRendering.openQuery(title, queryString, createQuery)
		};
	}

	/******************************************************************************************************
	 * Executes a query and shows it in a window, together with an editor if CodeMirror is available.
	 ******************************************************************************************************/
	static openQuery(title, queryString, createQuery) {
		const content = $("<div>");
		Overlays.showModal(title ?? "Query", content);
		CFWQueryRendering.showQuery(content[0], String(queryString ?? ""), createQuery);
	}

	/** Set by CFWQueryEditor. This class does not import it, as both of them need each other. */
	static showQuery = (element, queryString, createQuery) => {
		const query = createQuery(queryString);
		CFWQueryRendering.render(element, query.execute(), createQuery);
	};

	/******************************************************************************************************
	 * Shows the results of one or multiple queries. "| globals multidisplay=..." defines the columns:
	 *   - a number from 1 to 6
	 *   - an array with ratios like [1, 2, 1]
	 *   - true or "meta": the width in percent is defined with "| metadata multipercent=..."
	 ******************************************************************************************************/
	static renderAllQueryResults(target, payload, options) {

		//-----------------------------------
		// Handle Emptiness
		if(payload.length === 0) {
			target.append($("<p>").text("The result is empty."));
			return;
		}

		//-----------------------------------
		// Get Percent per Column
		const multidisplay = payload[0].globals?.multidisplay ?? 1;
		const isMetaBased = (multidisplay === true || multidisplay === "true" || multidisplay === "meta");

		let widths = [100];
		if(Array.isArray(multidisplay)) {
			const ratios = multidisplay.map(Number).filter(ratio => ratio > 0);
			const total = ratios.reduce((sum, ratio) => sum + ratio, 0);
			if(ratios.length > 0) { widths = ratios.map(ratio => 100 * ratio / total); }
		}else if(!isMetaBased) {
			const count = Math.min(6, Math.max(1, Math.trunc(Number(multidisplay)) || 1));
			widths = new Array(count).fill(100 / count);
		}

		//-----------------------------------
		// Create rows and columns
		let row = null;
		let rowWidth = 0;
		payload.forEach((queryResult, index) => {

			let width = widths[index % widths.length];
			let isNewRow = (index % widths.length === 0);
			if(isMetaBased) {
				const percent = Number(queryResult.metadata?.multipercent);
				width = (percent > 0 && percent <= 100) ? percent : 100;
				isNewRow = (row === null || rowWidth + width > 100);
			}

			if(isNewRow) {
				row = $("<div>").addClass("cfwq-row");
				rowWidth = 0;
				target.append(row);
			}
			rowWidth += width;

			const column = $("<div>").addClass("cfwq-column").css("width", width+"%");
			row.append(column);
			CFWQueryRendering.renderQueryResult(column, queryResult, options);
		});
	}

	/******************************************************************************************************
	 * Shows the result of a single query. A problem with it does not affect the other results.
	 ******************************************************************************************************/
	static renderQueryResult(target, queryResult, options) {
		const content = $("<div>").addClass("cfwq-result");
		target.append(content);
		try {
			CFWQueryRendering.renderContent(content, queryResult, options);
		}catch(e) {
			content.append(RenderUtils.createMessage("ERROR", e.message));
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static renderContent(target, queryResult, options) {

		const metadata = queryResult.metadata ?? {};
		const settings = queryResult.displaySettings ?? {};
		const records = toArray(queryResult.records);

		//-----------------------------------
		// Title & Description
		if(RenderUtils.isTrue(metadata.title)) {
			const hasDuration = RenderUtils.isTrue(metadata.titleduration) && queryResult.execTimeMillis >= 0;
			target.append($("<p>").addClass("cfwq-title").text(
					String(metadata.name ?? "")+(hasDuration ? " ("+(queryResult.execTimeMillis / 1000).toFixed(3)+"s)" : "")));
		}
		if(!isNullOrEmpty(metadata.description)) {
			target.append($("<p>").addClass("cfwq-preline").text(RenderUtils.toText(metadata.description)));
		}

		//-----------------------------------
		// Handle Emptiness
		if(records.length === 0) {
			target.append($("<p>").text("The result is empty."));
			return;
		}

		//-----------------------------------
		// Zoom: percentage for the command display. The command chart has a parameter with the same name
		// that is true or false, see renderAsChart()
		const rendererName = String(settings.as ?? "table").trim().toLowerCase();
		if(rendererName !== "chart" && /^\s*\d+(\.\d+)?\s*%?\s*$/.test(String(settings.zoom ?? ""))) {
			target.css("zoom", Number.parseFloat(settings.zoom)+"%");
		}

		//-----------------------------------
		// Render Definition
		const bgstylefield = settings.bgstylefield ?? null;
		const textstylefield = settings.textstylefield ?? null;
		const isNoStyle = name => name !== bgstylefield && name !== textstylefield;

		// the first record does not necessarily have all fields
		const allFields = (isNullOrEmpty(queryResult.detectedFields) ? Object.keys(records[0]) : toArray(queryResult.detectedFields)).filter(isNoStyle);
		const visiblefields = isNullOrEmpty(settings.visiblefields) ? allFields : toArray(settings.visiblefields).filter(isNoStyle);

		const customizers = {};
		for(const [fieldname, formats] of Object.entries(settings.fieldFormats ?? {})) {
			customizers[fieldname] = FieldFormatters.createCustomizer(toArray(formats), options);
		}

		const definition = {
			  data: records
			, titlefields: isNullOrEmpty(settings.titlefields) ? null : toArray(settings.titlefields)
			, titleformat: settings.titleformat ?? null
			, visiblefields, bgstylefield, textstylefield, customizers, options
		};

		//-----------------------------------
		// Render!!!
		if(rendererName === "chart") {
			target.append(CFWQueryRendering.renderAsChart(definition, settings, allFields));
			return;
		}

		target.append(RendererRegistry.get("dataviewer").render(new RenderDefinition({
			...definition
			, rendererSettings: {
				  table: { stickyheader: RenderUtils.isTrue(settings.sticky) }
				// override the defaults with the custom settings of the query
				, [rendererName]: {
					  ...((rendererName === "table") ? { stickyheader: RenderUtils.isTrue(settings.sticky) } : {})
					, ...CFWQueryRendering.toObject(settings.settings)
				}
				, dataviewer: {
					  renderer: rendererName
					, menu: settings.menu
					, pagination: settings.pagination
					, sizes: settings.sizes
					, defaultsize: settings.defaultsize
					, download: settings.download
					, print: settings.print
					// an empty array means: sort by all fields
					, sortoptions: Array.isArray(settings.sortoptions) && settings.sortoptions.length === 0 ? visiblefields : settings.sortoptions
				}
			}
		})));
	}

	/******************************************************************************************************
	 * @param settings the parameters of the command chart
	 * @param fieldnames all detected fields, except the ones for colors
	 ******************************************************************************************************/
	static renderAsChart(definition, settings, fieldnames) {

		const chart = {
			  charttype: settings.type ?? "line"
			, pointradius: 1
			, padding: "2px"
			// the first and the last field if not specified
			, xfield: isNullOrEmpty(settings.x) ? fieldnames[0] : settings.x
			, yfield: isNullOrEmpty(settings.y) ? fieldnames.at(-1) : settings.y
		};

		// parameters that are null use the default of the renderer. Except ymin: null means that the axis adapts to
		// the values, while the default is 0
		for(const [name, value] of Object.entries({ ...settings, ...CFWQueryRendering.toObject(settings.settings) })) {
			if((value !== null && value !== undefined) || (name === "ymin" && value === null)) { chart[name] = value; }
		}

		// a percentage comes from a previous command display
		if(chart.zoom !== undefined && !["true", "false"].includes(String(chart.zoom).trim().toLowerCase())) { delete chart.zoom; }

		return RendererRegistry.get("chart").render(new RenderDefinition({
			  ...definition
			// groupby is deprecated
			, titlefields: toArray(settings.by ?? settings.groupby)
			, rendererSettings: { chart }
		}));
	}

	/******************************************************************************************************
	 * The parameter settings is an object, or a string with JSON.
	 ******************************************************************************************************/
	static toObject(settings) {
		if(typeof settings === "string" && settings.trim() !== "") {
			try { settings = JSON.parse(settings); }
			catch(e) { throw new Error("The parameter 'settings' is not valid JSON: "+e.message, { cause: e }); }
		}
		return (settings !== null && typeof settings === "object" && !Array.isArray(settings)) ? settings : {};
	}
}
