/**************************************************************************************************************
 * The renderers that display every record as a colored tile or bar.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors, CFWStyle } from "../CFWColors.js";
import { $ } from "../Libraries.js";
import { Overlays } from "../Overlays.js";
import { RendererRegistry } from "../RendererRegistry.js";
import { RenderUtils } from "../RenderUtils.js";
import { renderTable } from "./RendererTable.js";

/**************************************************************************************************************
 * Creates a table with all fields of a record.
 **************************************************************************************************************/
export function createDetailsTable(renderDef, record) {
	return renderTable(renderDef.with({
		  data: [record]
		, visiblefields: Object.keys(record).filter(name => name !== renderDef.bgstylefield && name !== renderDef.textstylefield)
		, rendererSettings: { table: { verticalize: true } }
	}));
}

/**************************************************************************************************************
 * Shows the details of the record when the mouse is over the element, and in a window when it is clicked.
 **************************************************************************************************************/
export function addDetails(element, renderDef, record, hasPopover) {

	element.addClass("cfwq-clickable").attr({ role: "button", tabindex: "0" });
	if(RenderUtils.isTrue(hasPopover)) { Overlays.addPopover(element, () => createDetailsTable(renderDef, record)); }

	const showDetails = event => {
		// links and buttons in a tile keep their function
		if(event.target !== element[0] && $(event.target).closest("a, button").length > 0) { return; }
		event.stopPropagation();
		Overlays.showModal("Details", createDetailsTable(renderDef, record));
	};
	element.on("click", showDetails);
	element.on("keydown", event => { if(event.key === "Enter" && event.target === element[0]) { showDetails(event); } });
}

/**************************************************************************************************************
 * Rounds the corners of a tile.
 *
 * @param borderstyle null | 'none' | 'round' | 'superround' | 'asymmetric' | 'superasymmetric' | 'ellipsis'
 * @param radius for the style 'round', in pixels
 **************************************************************************************************************/
export function addBorder(tile, settings, radius) {

	if(!RenderUtils.isNullOrEmpty(settings.border)) { tile.css("border", String(settings.border)); }

	const size = factor => (radius * factor)+"px";
	const styles = {
		  round: size(1)
		, superround: size(2)
		, asymmetric: size(2.4)+" "+size(0.8)
		, superasymmetric: size(5)+" "+size(2)
		, ellipsis: "50%"
	};
	const borderRadius = styles[String(settings.borderstyle ?? "").toLowerCase()];
	if(borderRadius !== undefined) { tile.css("border-radius", borderRadius); }
}

/** Size factors come from the query, make sure they are a number. */
export function getSizeFactor(settings) {
	const factor = Number(settings.sizefactor);
	return (factor > 0 && factor <= 100) ? factor : 1;
}

/**************************************************************************************************************
 * Displays every record as a colored tile.
 *
 * @param rendererName name of the renderer whose settings should be used
 * @param overrides settings that cannot be changed by the query
 **************************************************************************************************************/
export function renderTiles(renderDef, rendererName = "tiles", overrides = {}) {

	//-----------------------------------
	// Render Specific settings
	const settings = { ...renderDef.getSettings(rendererName, {
		// size factor for the text in the tile, or tile size of labels are not shown
		sizefactor: 1,
		// show or hide labels
		showlabels: true,
		// the border style of the tile: null | 'none' | 'round' | 'superround' | 'asymmetric' | 'superasymmetric' | 'ellipsis'
		borderstyle: null,
		// the border that should be applied, like '1px solid black'
		border: null,
		// show a popover with details about the data when hovering a tile
		popover: false
	}), ...overrides };

	const sizeFactor = getSizeFactor(settings);
	const isShowLabels = RenderUtils.isTrue(settings.showlabels);

	//-----------------------------------
	// Create Tiles
	const wrapper = $("<div>").addClass("cfwq-tiles").toggleClass("cfwq-tiles-labels", isShowLabels);

	for(const record of renderDef.data) {

		const tile = $("<div>").addClass("cfwq-tile");
		renderDef.colorizeElement(record, tile, "bg");
		renderDef.colorizeElement(record, tile, "text");
		addBorder(tile, settings, 10 * sizeFactor);
		addDetails(tile, renderDef, record, settings.popover);

		if(isShowLabels) {
			const padding = (sizeFactor <= 1) ? 4 : (sizeFactor <= 1.5) ? 8 : (sizeFactor <= 2.5) ? 16 : 24;
			tile.css("padding", padding+"px");
			tile.append($("<strong>").css("font-size", (18 * sizeFactor)+"px").append(renderDef.getTitle(record, "tiles")));

			for(const fieldname of renderDef.visiblefields) {
				tile.append($("<span>").css("font-size", (10 * sizeFactor)+"px").append(
					  $("<strong>").text(fieldname+":\u00a0")
					, renderDef.getCustomizedValue(record, fieldname, "tiles")
				));
			}
		}else {
			tile.css({ width: (50 * sizeFactor)+"px", height: (50 * sizeFactor)+"px" });
			tile.attr("aria-label", renderDef.getTitleString(record));
		}
		wrapper.append(tile);
	}
	return wrapper;
}

/**************************************************************************************************************
 * Displays all records as a bar with colors.
 **************************************************************************************************************/
export function renderStatusBar(renderDef, isReverse = false, rendererName = isReverse ? "statusbarreverse" : "statusbar") {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings(rendererName, {
		//height for the status bar
		height: "100%",
		// min height for the statusbar
		minheight: "10px",
		// define if the order of the items should be reversed
		reverse: isReverse,
		// show a popover with details about the data when hovering a tile
		popover: true
	});

	const bar = $("<div>").addClass("cfwq-statusbar").css("height", String(settings.height));
	bar.toggleClass("cfwq-reverse", RenderUtils.isTrue(settings.reverse));

	for(const record of renderDef.data) {
		const part = $("<div>").css("min-height", String(settings.minheight)).attr("aria-label", renderDef.getTitleString(record));
		renderDef.colorizeElement(record, part, "bg");
		addDetails(part, renderDef, record, settings.popover);
		bar.append(part);
	}
	return bar;
}

/**************************************************************************************************************
 * Displays one tile with the worst status of all records, and a bar with all of them.
 **************************************************************************************************************/
export function renderTileAndBar(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings("tileandbar", {
		// Class or color to use for the tile that sums up the status of all records
		summarystyle: null,
		// Class or color to use for the text of the tile
		summarytextstyle: "white",
		borderstyle: null,
		border: null
	});

	//---------------------------------
	// Evaluate summarystyle
	const summaryStyle = settings.summarystyle ?? renderDef.data.reduce(
			(worst, record) => CFWColors.getThresholdWorse(worst, record[renderDef.bgstylefield]), CFWStyle.notevaluated);

	//--------------------------
	// Create Tile, shows all records as small tiles in the details
	const createDetails = () => renderTiles(renderDef, "tileandbar", { showlabels: false, popover: true, sizefactor: 0.5 });

	const tile = $("<div>").addClass("cfwq-summary cfwq-clickable").attr({ role: "button", tabindex: "0", "aria-label": "Details" });
	CFWColors.colorizeElement(tile, summaryStyle, "bg");
	CFWColors.colorizeElement(tile, settings.summarytextstyle, "text");
	addBorder(tile, settings, 10);

	const showDetails = () => Overlays.showModal("Details", createDetails());
	Overlays.addPopover(tile, createDetails);
	tile.on("click", showDetails);
	tile.on("keydown", event => { if(event.key === "Enter") { showDetails(); } });

	return $("<div>").addClass("cfwq-tileandbar").append(tile, renderStatusBar(renderDef).css("height", "10%"));
}

RendererRegistry.register("tiles", "Tiles", renderDef => renderTiles(renderDef));
RendererRegistry.register("tileandbar", "Tile and Bar", renderTileAndBar);
RendererRegistry.register("statustiles", "Status Tiles", renderDef => renderTiles(renderDef, "statustiles", { showlabels: false, popover: true }));
