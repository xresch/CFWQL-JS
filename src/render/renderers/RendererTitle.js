/**************************************************************************************************************
 * Displays only the title of every record, defined with the parameters titlefields and titleformat.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "../Libraries.js";
import { RendererRegistry } from "../RendererRegistry.js";

export function renderTitle(renderDef) {
	const wrapper = $("<div>").addClass("cfwq-titles");
	for(const record of renderDef.data) {
		const title = $("<div>").append(renderDef.getTitle(record, "title"));
		renderDef.colorizeElement(record, title, "bg");
		renderDef.colorizeElement(record, title, "text");
		wrapper.append(title);
	}
	return wrapper;
}

RendererRegistry.register("title", "Title", renderTitle);
