import { $ } from "../Libraries.js";
import { RendererRegistry } from "../RendererRegistry.js";

/**************************************************************************************************************
 * Displays only the title of every record, defined with the parameters titlefields and titleformat.
 *
 * @author Reto Scheiwiller, (c) Copyright 2024
 * @license MIT-License
 **************************************************************************************************************/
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
