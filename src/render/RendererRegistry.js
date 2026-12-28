/**************************************************************************************************************
 * Holds all renderers, CFW.render in the Java project.
 *
 * A renderer is a function that gets a RenderDefinition and returns a jQuery object.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class RendererRegistry {

	static renderers = new Map();

	/******************************************************************************************************
	 * @param name used in queries: | display as=name
	 * @param label shown in the menu
	 ******************************************************************************************************/
	static register(name, label, renderFunction) {
		RendererRegistry.renderers.set(name, { name, label, render: renderFunction });
	}

	/******************************************************************************************************
	 * Returns the renderer, or the one for tables if the name is unknown.
	 ******************************************************************************************************/
	static get(name) {
		return RendererRegistry.renderers.get(String(name ?? "").trim().toLowerCase()) ?? RendererRegistry.renderers.get("table");
	}
}
