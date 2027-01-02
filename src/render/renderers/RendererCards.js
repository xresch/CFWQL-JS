/**************************************************************************************************************
 * Displays every record as a card.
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
import { createFieldList } from "./RendererPanels.js";

const NAME = "cards";

export function renderCards(renderDef) {

	//-----------------------------------
	// Render Specific settings
	const settings = renderDef.getSettings(NAME, {
		// the number of columns the cards should be displayed in
		maxcolumns: 3,
		//set to false to make the header bigger
		narrow: true
	});

	const columns = Math.min(12, Math.max(1, Math.trunc(Number(settings.maxcolumns)) || 3));
	const wrapper = $("<div>").addClass("cfwq-cards");
	wrapper[0].style.setProperty("--cfwq-columns", String(columns));

	for(const record of renderDef.data) {
		const header = $("<div>").addClass("cfwq-card-header").append(renderDef.getTitle(record, NAME));
		const card = $("<div>").addClass("cfwq-card").append(
				  header
				, $("<div>").addClass("cfwq-card-body").append(createFieldList(renderDef, record, renderDef.visiblefields, NAME)));

		header.toggleClass("cfwq-narrow", RenderUtils.isTrue(settings.narrow));
		CFWColors.colorizeElement(card, record[renderDef.bgstylefield], "border");
		CFWColors.colorizeElement(header, record[renderDef.bgstylefield], "bg");
		CFWColors.colorizeElement(card, record[renderDef.textstylefield], "text");
		wrapper.append(card);
	}
	return wrapper;
}

RendererRegistry.register(NAME, "Cards", renderCards);
