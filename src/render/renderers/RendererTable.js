/**************************************************************************************************************
 * Displays the records as a table.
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

const NAME = "table";

export function renderTable(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings(NAME, {
		// highlight the row below the mouse
		hover: true,
		striped: true,
		narrow: true,
		// keep the header visible while scrolling
		stickyheader: false,
		// if there is a single record, show one row for every field
		verticalize: false,
		// css classes for the headers
		headerclasses: []
	});

	const table = $("<table>").addClass("cfwq-table");
	table.toggleClass("cfwq-table-hover", RenderUtils.isTrue(settings.hover));
	table.toggleClass("cfwq-table-striped", RenderUtils.isTrue(settings.striped));
	table.toggleClass("cfwq-table-narrow", RenderUtils.isTrue(settings.narrow));

	const head = $("<tr>");
	const body = $("<tbody>");
	table.append($("<thead>").append(head), body);

	if(renderDef.data.length === 1 && RenderUtils.isTrue(settings.verticalize)) {
		//-----------------------------------
		// Verticalize Single Record
		head.append($("<th>").text("Name"), $("<th>").text("Value"));
		for(const fieldname of renderDef.visiblefields) {
			body.append($("<tr>").append(
				  $("<td>").text(fieldname)
				, $("<td>").append(renderDef.getCustomizedValue(renderDef.data[0], fieldname, NAME))
			));
		}
	}else {
		//-----------------------------------
		// Headers
		const headerClasses = Array.isArray(settings.headerclasses) ? settings.headerclasses : [settings.headerclasses];
		renderDef.visiblefields.forEach((fieldname, index) => {
			head.append($("<th>").attr("scope", "col").text(fieldname).addClass(String(headerClasses[index] ?? "")));
		});

		//-----------------------------------
		// Records
		for(const record of renderDef.data) { body.append(createRow(renderDef, record)); }
	}

	//-----------------------------------
	// Wrapper
	const wrapper = $("<div>").addClass("cfwq-table-wrapper").append(table);
	if(RenderUtils.isTrue(settings.stickyheader)) { wrapper.addClass("cfwq-sticky"); }
	return wrapper;
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
function createRow(renderDef, record) {

	const row = $("<tr>");
	renderDef.colorizeElement(record, row, "table");
	renderDef.colorizeElement(record, row, "text");

	// Set text to white if bg is set but textcolor not
	const bgColor = record[renderDef.bgstylefield];
	if(renderDef.textstylefield !== null
	&& RenderUtils.isNullOrEmpty(record[renderDef.textstylefield])
	&& !RenderUtils.isNullOrEmpty(bgColor)
	&& bgColor !== "cfw-none") {
		row.addClass("text-cfw-white");
	}

	for(const fieldname of renderDef.visiblefields) {
		row.append($("<td>").append(renderDef.getCustomizedValue(record, fieldname, NAME)));
	}
	return row;
}

RendererRegistry.register(NAME, "Table", renderTable);
