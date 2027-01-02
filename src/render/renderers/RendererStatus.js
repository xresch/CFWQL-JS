/**************************************************************************************************************
 * The renderers statuslist and statusmap: display every record as a small colored tile.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "../Libraries.js";
import { RendererRegistry } from "../RendererRegistry.js";
import { RenderUtils } from "../RenderUtils.js";
import { addBorder, addDetails, getSizeFactor, renderStatusBar } from "./RendererTiles.js";

/**************************************************************************************************************
 * Displays a small colored tile and the title for every record.
 **************************************************************************************************************/
export function renderStatusList(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings("statuslist", {
		// size factor for the tile and the text
		sizefactor: 1,
		// show or hide labels
		showlabels: true,
		// the border style of the tile: null | 'none' | 'round' | 'superround' | 'asymmetric' | 'superasymmetric' | 'ellipsis'
		borderstyle: null,
		// the border that should be applied, like '1px solid black'
		border: null,
		// show a popover with details about the data when hovering a tile
		popover: true
	});

	const sizeFactor = getSizeFactor(settings);
	const wrapper = $("<div>").addClass("cfwq-statuslist");

	for(const record of renderDef.data) {
		const tile = $("<div>").css({ width: (20 * sizeFactor)+"px", height: (20 * sizeFactor)+"px" })
							.attr("aria-label", renderDef.getTitleString(record));
		renderDef.colorizeElement(record, tile, "bg");
		addBorder(tile, settings, 3 * sizeFactor);
		addDetails(tile, renderDef, record, settings.popover);

		const item = $("<div>").addClass("cfwq-statuslist-item").append(tile);
		if(RenderUtils.isTrue(settings.showlabels)) {
			item.append($("<span>").css("font-size", (18 * sizeFactor)+"px").append(renderDef.getTitle(record, "statuslist")));
		}
		wrapper.append(item);
	}
	return wrapper;
}

/**************************************************************************************************************
 * Calculates the number of columns and rows, so that the cells are about as wide as high.
 **************************************************************************************************************/
export function calculateMapSize(width, height, itemCount) {

	let aspectRatio = width / height;
	if(!Number.isFinite(aspectRatio) || aspectRatio <= 0) { aspectRatio = 1; }

	const columns = Math.min(itemCount, Math.max(1, Math.ceil(Math.sqrt(itemCount * aspectRatio))));
	return { columns, rows: Math.max(1, Math.ceil(itemCount / columns)) };
}

/**************************************************************************************************************
 * Displays every record as a colored cell of a map that takes up the whole space.
 **************************************************************************************************************/
export function renderStatusMap(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings("statusmap", {
		// aspect ratio factors, used to calculate number of columns in the map. Default is the size of the map
		widthfactor: -1,
		heightfactor: -1,
		// show a popover with details about the data when hovering a cell
		popover: true
	});

	const map = $("<div>").addClass("cfwq-statusmap");
	for(const record of renderDef.data) {
		const cell = $("<div>").attr("aria-label", renderDef.getTitleString(record));
		renderDef.colorizeElement(record, cell, "bg");
		addDetails(cell, renderDef, record, settings.popover);
		map.append(cell);
	}

	//-----------------------------------
	// Set Columns and Rows
	const setSize = (width, height) => {
		const { columns, rows } = calculateMapSize(width, height, renderDef.data.length);
		map.css({ "grid-template-columns": "repeat("+columns+", 1fr)", "grid-template-rows": "repeat("+rows+", 1fr)" });
	};

	const { widthfactor, heightfactor } = settings;
	const isFixed = Number(widthfactor) > 0 && Number(heightfactor) > 0;
	setSize(isFixed ? Number(widthfactor) : 1, isFixed ? Number(heightfactor) : 1);

	const wrapper = $("<div>").addClass("cfwq-statusmap-wrapper").append(map);
	if(!isFixed && globalThis.ResizeObserver !== undefined) { observeSize(wrapper[0], setSize); }
	return wrapper;
}

/**************************************************************************************************************
 * Calls the function when the size of the element changes by at least 10%.
 *
 * The original does not use a ResizeObserver, because it "sometimes causes infinite loops and causes high CPU
 * consumption": the number of rows changes the height of the map, what changes the number of rows again.
 * This cannot happen here. The observed element is the wrapper, and the map is positioned absolute inside of it
 * (see cfwquery.css). So the size of the wrapper only depends on the page, never on the columns and rows.
 **************************************************************************************************************/
function observeSize(element, onResize) {

	let lastWidth = 0;
	let lastHeight = 0;
	let wasConnected = false;

	const observer = new ResizeObserver(entries => {

		// Removing the element from the page is also a change of the size: clean up
		if(!element.isConnected) {
			if(wasConnected) { observer.disconnect(); }
			return;
		}
		wasConnected = true;

		const { width, height } = entries[entries.length - 1].contentRect;
		if(width <= 0 || height <= 0) { return; }
		if(Math.abs(width - lastWidth) < 0.1 * width && Math.abs(height - lastHeight) < 0.1 * height) { return; }
		lastWidth = width;
		lastHeight = height;
		onResize(width, height);
	});
	observer.observe(element);
}

RendererRegistry.register("statuslist", "Status List", renderStatusList);
RendererRegistry.register("statusbar", "Status Bar", renderDef => renderStatusBar(renderDef));
RendererRegistry.register("statusbarreverse", "Status Bar Reverse", renderDef => renderStatusBar(renderDef, true));
RendererRegistry.register("statusmap", "Status Map", renderStatusMap);
