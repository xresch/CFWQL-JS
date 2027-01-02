/**************************************************************************************************************
 * Displays the title fields on the left and the visible fields on the right side. A click on a record shows a
 * list with all fields.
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
import { createFieldList, createPanel } from "./RendererPanels.js";

const NAME = "properties";

export function renderProperties(renderDef) {

	//-----------------------------------
	// Render Specific settings
	// The original reads them from 'panels', therefore both names are supported
	const settings = renderDef.getSettings(NAME, renderDef.getSettings("panels", {
		//set to true to make the header smaller
		narrow: true
	}));

	const wrapper = $("<div>").addClass("cfwq-panels");
	for(const record of renderDef.data) {

		//-------------------------
		// Title: Title Fields & Visible Fields
		const createProperty = (fieldname, tag) => $(tag).addClass("cfwq-property").append(
				  $("<b>").text(fieldname+":\u00a0")
				, $("<span>").addClass("cfwq-muted").append(renderDef.getCustomizedValue(record, fieldname, NAME)));

		const title = $("<div>").addClass("cfwq-properties").append(
				  $("<div>").addClass("cfwq-properties-title").append(renderDef.titlefields.map(name => createProperty(name, "<div>")))
				, $("<div>").addClass("cfwq-properties-fields").append(renderDef.visiblefields.map(name => createProperty(name, "<span>"))));

		//-------------------------
		// Content: All fields
		const allFields = Object.keys(record).filter(name => name !== renderDef.bgstylefield && name !== renderDef.textstylefield);

		const panel = createPanel({
			  title: title
			, content: createFieldList(renderDef, record, allFields, NAME)
			, isNarrow: RenderUtils.isTrue(settings.narrow)
		});

		//-------------------------
		// Color Bar
		const bgStyle = record[renderDef.bgstylefield];
		if(!RenderUtils.isNullOrEmpty(bgStyle)) {
			const bar = $("<div>").addClass("cfwq-colorbar");
			CFWColors.colorizeElement(bar, bgStyle, "bg");
			panel.prepend(bar);
		}
		wrapper.append(panel);
	}
	return wrapper;
}

RendererRegistry.register(NAME, "Properties", renderProperties);
