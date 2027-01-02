/**************************************************************************************************************
 * The renderer for panels: displays every record as a panel that can be opened.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors } from "../CFWColors.js";
import { $ } from "../Libraries.js";
import { RendererRegistry } from "../RendererRegistry.js";
import { RenderUtils } from "../RenderUtils.js";

/**************************************************************************************************************
 * Creates the list with the values of a record.
 **************************************************************************************************************/
export function createFieldList(renderDef, record, fieldnames, rendererName) {
	const list = $("<ul>");
	for(const fieldname of fieldnames) {
		list.append($("<li>").append(
			  $("<strong>").text(fieldname+":\u00a0")
			, renderDef.getCustomizedValue(record, fieldname, rendererName)
		));
	}
	return list;
}

/**************************************************************************************************************
 * Creates a panel with a title. The content is opened and closed with a click on the title.
 *
 * @param cardStyle color of the panel, or null
 * @param textStyle color of the text, or null
 * @param isNarrow use a smaller header
 **************************************************************************************************************/
export function createPanel({ title, content, cardStyle = null, textStyle = null, isNarrow = true }) {

	const header = $("<div>").addClass("cfwq-card-header cfwq-panel-header")
						.attr({ role: "button", tabindex: "0", "aria-expanded": "false" })
						.append($("<span>").addClass("cfwq-panel-arrow").attr("aria-hidden", "true").text("\u203a"), title);
	const body = $("<div>").addClass("cfwq-card-body").append(content).hide();
	const panel = $("<div>").addClass("cfwq-card").append(header, body);

	header.toggleClass("cfwq-narrow", isNarrow);
	CFWColors.colorizeElement(panel, cardStyle, "border");
	CFWColors.colorizeElement(header, cardStyle, "bg");
	CFWColors.colorizeElement(panel, textStyle, "text");

	//----------------------------
	// Open & Close
	const toggle = () => {
		const isOpen = (header.attr("aria-expanded") === "true");
		header.attr("aria-expanded", String(!isOpen));
		body.toggle(!isOpen);
	};
	// links and buttons in the title keep their function
	header.on("click", event => { if($(event.target).closest("a, button").length === 0) { toggle(); } });
	header.on("keydown", event => {
		if(event.target === header[0] && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); toggle(); }
	});

	return panel;
}

/**************************************************************************************************************
 * Displays every record as a panel that can be opened.
 **************************************************************************************************************/
export function renderPanels(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings("panels", {
		//set to true to make the header smaller
		narrow: true
	});

	const wrapper = $("<div>").addClass("cfwq-panels");
	for(const record of renderDef.data) {
		wrapper.append(createPanel({
			  title: renderDef.getTitle(record, "panels")
			, content: createFieldList(renderDef, record, renderDef.visiblefields, "panels")
			, cardStyle: record[renderDef.bgstylefield]
			, textStyle: record[renderDef.textstylefield]
			, isNarrow: RenderUtils.isTrue(settings.narrow)
		}));
	}
	return wrapper;
}

RendererRegistry.register("panels", "Panels", renderPanels);
