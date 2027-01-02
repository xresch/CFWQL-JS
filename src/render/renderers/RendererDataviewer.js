/**************************************************************************************************************
 * Displays the records with a menu (filter, page size, sort, display as, download, print) and pages.
 *
 * The button to store the data of the original needs the server of CFW and does not exist here.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "../Libraries.js";
import { Overlays } from "../Overlays.js";
import { RendererRegistry } from "../RendererRegistry.js";
import { RenderUtils } from "../RenderUtils.js";
import { TEXT_FORMATS } from "./RendererText.js";

const NAME = "dataviewer";

/** The renderers that can be chosen with "Display As", in the order of the menu */
const DISPLAY_AS = ["table", "panels", "properties", "cards", "tiles", "tileandbar", "statustiles", "statuslist"
		, "statusbar", "statusbarreverse", "statusmap", "title", "csv", "json", "xml", "texttable"];

/** Space on the paper in pixels, without the margins. Fits for A4 and Letter */
const PAPER_WIDTH = { portrait: 690, landscape: 950 };

const DEFAULT_SETTINGS = {
	// The name of the initial renderer
	renderer: "table",
	// Defines how the menu should be rendered: 'default' | 'button' | 'none' | true | false
	menu: "default",
	// Toggle if the menu should include a button to download or print the data
	download: true,
	print: false,
	// Defines how the pagination should be rendered: 'both' | 'top' | 'bottom' | 'none' | true | false
	pagination: "both",
	// The options for the page size selector
	sizes: [10, 25, 50, 100, 200, 500, 1000, 10000],
	// The size selected by default
	defaultsize: 50,
	// null: no sorting, array: names of fields, object: { label: [ [fieldnames], [directions] ] }
	sortoptions: null
};

const isOff = value => value === false || ["none", "false"].includes(String(value).trim().toLowerCase());

export function renderDataviewer(renderDef) {

	//-----------------------------------
	// Settings: parameters that are not defined in the query are null
	const custom = Object.fromEntries(Object.entries(renderDef.rendererSettings[NAME] ?? {}).filter(entry => !RenderUtils.isNullOrEmpty(entry[1])));
	const settings = { ...DEFAULT_SETTINGS, ...custom };
	settings.sizes = (Array.isArray(settings.sizes) ? settings.sizes : [settings.sizes])
						.map(Number).filter(size => Number.isInteger(size) && (size > 0 || size === -1));

	const defaultSize = Number(settings.defaultsize);
	const isValidSize = Number.isInteger(defaultSize) && (defaultSize > 0 || defaultSize === -1);
	const state = {
		  renderDef
		, settings
		, isPaginated: !isOff(settings.pagination)
		, renderer: String(settings.renderer).trim().toLowerCase()
		, filter: ""
		, sortOptions: createSortOptions(settings.sortoptions, renderDef.visiblefields)
		, sort: 0
		, pageSize: isValidSize ? defaultSize : 50
		, page: 1
	};
	if(!settings.sizes.includes(state.pageSize)) { settings.sizes = [...settings.sizes, state.pageSize].sort((a, b) => a - b); }

	//-----------------------------------
	// Render without menu and pages
	if(isOff(settings.menu)) {
		const { records } = getRecords({ ...state, isPaginated: false });
		return renderRecords(state, records);
	}

	//-----------------------------------
	// Render Dataviewer
	const content = $("<div>").addClass("cfwq-dataviewer-content");
	const update = page => {
		state.page = page;
		renderPage(state, content, update);
	};

	const viewer = $("<div>").addClass("cfwq-dataviewer").append(createMenu(state, () => update(1)), content);
	update(1);
	return viewer;
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function renderRecords(state, records) {
	return RendererRegistry.get(state.renderer).render(state.renderDef.with({ data: records }));
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function renderPage(state, content, update) {

	const { records, total, pageCount } = getRecords(state);

	RenderUtils.clear(content);
	const position = String(state.settings.pagination).trim().toLowerCase();
	if(["both", "top", "true"].includes(position)) { content.append(createNavigation(state, total, pageCount, update)); }
	content.append($("<div>").addClass("cfwq-dataviewer-result").append(renderRecords(state, records)));
	if(["both", "bottom", "true"].includes(position)) { content.append(createNavigation(state, total, pageCount, update)); }
}

//#############################################################################################################
// Filter, Sort & Pages
//#############################################################################################################

/**************************************************************************************************************
 * Returns the records of the current page, and corrects the page if it does not exist.
 **************************************************************************************************************/
function getRecords(state) {

	let records = filterRecords(state.renderDef.data, state.filter);
	if(state.sortOptions.length > 0) { records = sortRecords(records, state.sortOptions[state.sort]); }

	const total = records.length;
	if(!state.isPaginated || state.pageSize === -1) { return { records, total, pageCount: 1 }; }

	const pageCount = Math.max(1, Math.ceil(total / state.pageSize));
	state.page = Math.min(Math.max(1, state.page), pageCount);

	const offset = state.pageSize * (state.page - 1);
	return { records: records.slice(offset, offset + state.pageSize), total, pageCount };
}

/**************************************************************************************************************
 * Searches in the JSON string of the records. The filter can contain "*", everything else is text.
 **************************************************************************************************************/
export function filterRecords(records, filter) {

	const lower = String(filter ?? "").toLowerCase();
	if(lower === "") { return records; }

	if(!lower.includes("*")) { return records.filter(record => JSON.stringify(record).toLowerCase().includes(lower)); }

	// Searching the parts one after the other finds the same as the regular expression "a.*b", but cannot
	// get slow for filters with many "*"
	const parts = lower.split("*").filter(part => part !== "");
	return records.filter(record => {
		const text = JSON.stringify(record).toLowerCase();
		let position = 0;
		for(const part of parts) {
			const index = text.indexOf(part, position);
			if(index === -1) { return false; }
			position = index + part.length;
		}
		return true;
	});
}

/**************************************************************************************************************
 * @param option { fields: [fieldnames], directions: ["asc" or "desc"] }
 **************************************************************************************************************/
export function sortRecords(records, option) {

	// texts are compared without upper and lower case, null is greater than all the other values
	const toComparable = value => (typeof value === "string") ? value.toLowerCase()
								: (value !== null && typeof value === "object") ? JSON.stringify(value) : value;
	const rank = value => (value === undefined) ? 3 : (value === null) ? 2 : Number.isNaN(value) ? 4 : 1;

	const compare = (a, b) => {
		if(rank(a) !== rank(b)) { return rank(a) - rank(b); }
		if(typeof a !== typeof b) { a = String(a); b = String(b); }
		return (a < b) ? -1 : (a > b) ? 1 : 0;
	};

	return [...records].sort((recordA, recordB) => {
		for(let i = 0; i < option.fields.length; i++) {
			const field = option.fields[i];
			const result = compare(toComparable(recordA[field]), toComparable(recordB[field]));
			if(result !== 0) { return (option.directions[i] === "desc") ? -result : result; }
		}
		return 0;
	});
}

/**************************************************************************************************************
 * Creates the options for the sort selection: first all of them as they have been defined, then the reverse.
 *
 * @param sortoptions  null, an array with field names, or an object like
 *			{ "By Name": [ ["LASTNAME", "FIRSTNAME"], ["asc", "desc"] ] }
 **************************************************************************************************************/
export function createSortOptions(sortoptions, visiblefields) {

	if(sortoptions === null || sortoptions === undefined || sortoptions === false) { return []; }

	const toArray = value => (value === null || value === undefined) ? [] : Array.isArray(value) ? value : [value];

	let options;
	if(typeof sortoptions === "object" && !Array.isArray(sortoptions)) {
		options = Object.entries(sortoptions).map(([label, value]) => {
			const [fields, directions] = Array.isArray(value) ? value : [value];
			return { label, fields: toArray(fields).map(String), directions: toArray(directions).map(direction => String(direction).toLowerCase()) };
		});
	}else {
		const fields = (Array.isArray(sortoptions) && sortoptions.length > 0) ? sortoptions
						: (typeof sortoptions === "string") ? [sortoptions] : visiblefields;
		options = fields.map(field => ({ label: String(field), fields: [String(field)], directions: ["asc"] }));
	}

	const reversed = options.map(option => ({
		  label: "\u2193 "+option.label
		, fields: option.fields
		, directions: option.fields.map((field, index) => (option.directions[index] === "desc") ? "asc" : "desc")
	}));
	return [...options.map(option => ({ ...option, label: "\u2191 "+option.label })), ...reversed];
}

//#############################################################################################################
// Menu
//#############################################################################################################

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function createMenu(state, onChange) {

	const { settings } = state;
	const menu = $("<div>").addClass("cfwq-dataviewer-menu");
	const isButton = (String(settings.menu).toLowerCase() === "button");

	const addItem = (label, element) => menu.append($("<label>").append($("<span>").text(label), element));
	const createSelect = (options, selected, onSelect) => {
		const select = $("<select>");
		for(const [value, label] of options) { select.append($("<option>").attr("value", String(value)).text(String(label))); }
		return select.val(String(selected)).on("change", () => { onSelect(select.val()); onChange(); });
	};

	//--------------------------------------
	// Menu Button
	const menuButton = RenderUtils.createButton("\u2630", () => {
		menu.toggle();
		menuButton.attr("aria-expanded", String(menu.css("display") !== "none"));
	}).attr({ "aria-label": "Menu", "aria-expanded": "false", title: "Menu" });

	//--------------------------------------
	// Filter
	const filter = $("<input>").attr({ type: "text", placeholder: "Filter..." });
	filter.on("change", () => {
		state.filter = String(filter.val());
		filter.toggleClass("cfwq-highlight", state.filter !== "");
		menuButton.toggleClass("cfwq-highlight", state.filter !== "");
		onChange();
	});
	addItem("Filter:", filter);

	//--------------------------------------
	// Page Size, Sort By & Display As
	if(state.isPaginated) {
		addItem("Page Size:", createSelect(settings.sizes.map(size => [size, (size === -1) ? "All" : size]), state.pageSize, value => { state.pageSize = Number(value); }));
	}
	if(state.sortOptions.length > 0) {
		addItem("Sort By:", createSelect(state.sortOptions.map((option, index) => [index, option.label]), 0, value => { state.sort = Number(value); }));
	}
	if(!DISPLAY_AS.includes(state.renderer)) { state.renderer = "table"; }
	addItem("Display As:", createSelect(DISPLAY_AS.map(name => [name, RendererRegistry.get(name).label]), state.renderer, value => { state.renderer = value; }));

	//--------------------------------------
	// Print & Download
	if(RenderUtils.isTrue(settings.print)) {
		menu.append(RenderUtils.createButton("Print", () => showPrintOptions(state)));
	}
	if(RenderUtils.isTrue(settings.download)) {
		// all records with all of their fields, without the filter
		const select = $("<select>").addClass("cfwq-btn").attr("aria-label", "Download").append($("<option>").attr("value", "").text("Download"));
		for(const [name, format] of Object.entries(TEXT_FORMATS)) { select.append($("<option>").attr("value", name).text(format.label)); }
		select.on("change", () => {
			const format = TEXT_FORMATS[select.val()];
			select.val("");
			if(format === undefined) { return; }
			RenderUtils.downloadText("data."+format.extension, format.create(state.renderDef.with({ visiblefields: null })));
		});
		menu.append(select);
	}

	if(!isButton) { return menu; }
	menu.addClass("cfwq-dataviewer-dropdown").hide();
	return $("<div>").addClass("cfwq-dataviewer-button").append(menuButton, menu);
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function createNavigation(state, total, pageCount, update) {

	const active = state.page;
	const list = $("<span>").addClass("cfwq-pages");

	const addButton = (page, label, ariaLabel, isDisabled = false) => {
		const button = RenderUtils.createButton(String(label), () => update(page)).attr("aria-label", ariaLabel).prop("disabled", isDisabled);
		if(page === active && label === page) { button.addClass("cfwq-active").attr("aria-current", "page"); }
		list.append(button);
	};

	//--------------------------------------
	// Up to three pages before, and one in the middle of the ones before
	const pages = [active];
	for(let page = active - 1; page >= 1 && page > active - 4; page--) { pages.unshift(page); }
	if(pages[0] > 3) { pages.unshift(Math.ceil((pages[0] - 1) / 2)); }

	//--------------------------------------
	// Fill up to eight pages, and one in the middle of the ones after
	let next = active + 1;
	for(; pages.length < 8 && next <= pageCount; next++) { pages.push(next); }
	if(next < pageCount - 1) { pages.push(next + Math.ceil((pageCount - next) / 2)); }

	addButton(1, "\u00ab", "First page", active === 1);
	addButton(Math.max(1, active - 1), "\u2039", "Previous page", active === 1);
	for(const page of pages) { addButton(page, page, "Page "+page); }
	addButton(Math.min(pageCount, active + 1), "\u203a", "Next page", active === pageCount);
	addButton(pageCount, "\u00bb", "Last page", active === pageCount);

	const text = total+" "+(total === 1 ? "Item" : "Items")+" on "+pageCount+" "+(pageCount === 1 ? "Page" : "Pages");
	return $("<nav>").attr("aria-label", "Page Navigation").addClass("cfwq-navigation").append($("<span>").text(text), list);
}

//#############################################################################################################
// Print
//#############################################################################################################

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function showPrintOptions(state) {

	const title = $("<input>").attr("type", "text").val("Report");
	const description = $("<input>").attr("type", "text");
	const landscape = $("<input>").attr("type", "checkbox");

	const columns = state.renderDef.visiblefields.map(fieldname => ({
		fieldname, checkbox: $("<input>").attr("type", "checkbox").prop("checked", true)
	}));
	const setAll = isChecked => { for(const column of columns) { column.checkbox.prop("checked", isChecked); } };

	const createItem = (label, input) => $("<label>").addClass("cfwq-form-item").append($("<span>").text(label), input);

	const content = $("<div>").append(
		  createItem("Page Title:", title)
		, createItem("Description:", description)
		, createItem("Landscape:", landscape)
		, $("<h4>").text("Columns")
		, RenderUtils.createButton("All", () => setAll(true))
		, RenderUtils.createButton("None", () => setAll(false))
		, $("<div>").addClass("cfwq-column-list").append(columns.map(column => $("<label>").append(column.checkbox, document.createTextNode(" "+column.fieldname))))
		, $("<p>").text("If colors are missing in the print dialog, enable the option for background graphics.")
	);

	content.append(RenderUtils.createButton("Create Print View", () => {
		const { records } = getRecords({ ...state, isPaginated: false });
		const definition = state.renderDef.with({
			data: records, visiblefields: columns.filter(column => column.checkbox.prop("checked")).map(column => column.fieldname)
		});
		const isCreated = openPrintView({
			  title: String(title.val())
			, description: String(description.val())
			, isLandscape: landscape.prop("checked")
			, renderer: state.renderer
			, content: RendererRegistry.get(state.renderer).render(definition)
		});
		if(!isCreated) { content.append(RenderUtils.createMessage("WARNING", "The browser has blocked the window of the print view.")); }
	}));

	Overlays.showModal("Create Print View", content);
}

/**************************************************************************************************************
 * Opens a window with the content and the css of this library.
 * @return false if the browser does not allow it
 **************************************************************************************************************/
function openPrintView({ title, description, isLandscape, renderer, content }) {

	const view = window.open("", "_blank");
	if(view === null) { return false; }

	const page = view.document;
	page.title = title;

	RenderUtils.copyStyles(page);
	const pageStyle = page.createElement("style");
	pageStyle.textContent = "@page { size: "+(isLandscape ? "landscape" : "portrait")+"; } * { print-color-adjust: exact; -webkit-print-color-adjust: exact; }";
	page.head.append(pageStyle);

	const heading = page.createElement("h1");
	heading.textContent = title;
	const text = page.createElement("p");
	text.textContent = description;
	const target = page.createElement("div");
	target.className = "cfwq cfwq-print cfwq-print-"+renderer;
	target.append(page.adoptNode(content[0]));
	breakLongWords(target);

	// results in cells can be scrolled if the query defines their size. Charts and the like adapt to it instead
	for(const nested of target.querySelectorAll(".cfwq-nested")) {
		if(nested.querySelector("canvas, .cfwq-statusmap-wrapper, .cfwq-tileandbar") !== null) { continue; }
		for(const name of ["width", "height"]) { nested.style.removeProperty(name); }
		nested.style.overflow = "visible";
	}

	page.body.append(heading, text, target);

	// the size is only known with the styles. The event of the links does not bubble, therefore "true"
	const fit = () => fitToPaper(target, isLandscape);
	page.head.addEventListener("load", fit, true);
	fit();

	view.focus();
	return true;
}

/**************************************************************************************************************
 * Permits line breaks in values that are a single long word, for example an address. Otherwise one of them would
 * be enough to make the whole table much smaller. The text itself stays the same.
 **************************************************************************************************************/
function breakLongWords(target) {
	const page = target.ownerDocument;
	for(const element of target.querySelectorAll(".cfwq-format, .cfwq-format *")) {
		for(const node of [...element.childNodes].filter(child => child.nodeType === Node.TEXT_NODE)) {
			const parts = node.data.split(/(\S{40})(?=\S)/u).filter(part => part !== "");
			if(parts.length > 1) { node.replaceWith(...parts.flatMap((part, index) => (index === 0) ? [part] : [page.createElement("wbr"), part])); }
		}
	}
}

/**************************************************************************************************************
 * Paper cannot be scrolled: everything that is wider gets printed smaller, see .cfwq-print in cfwquery.css. The
 * browsers do this too, but only up to a limit, and cut off the rest.
 **************************************************************************************************************/
function fitToPaper(target, isLandscape) {
	target.style.width = "min-content";
	const width = target.offsetWidth;
	target.style.width = "";
	const zoom = Math.min(1, (isLandscape ? PAPER_WIDTH.landscape : PAPER_WIDTH.portrait) / Math.max(1, width));
	target.style.setProperty("--cfwq-print-zoom", String(zoom));
}

RendererRegistry.register(NAME, "Dataviewer", renderDataviewer);
