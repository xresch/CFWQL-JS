/**************************************************************************************************************
 * Contains everything a renderer needs to display records. See the class CFWRenderer in the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors } from "./CFWColors.js";
import { FieldFormatters } from "./FieldFormatters.js";
import { $ } from "./Libraries.js";
import { RenderUtils } from "./RenderUtils.js";

export class RenderDefinition {

	// the records that should be rendered
	data = [];
	// names of the fields that are used for titles. Takes the first visible field if null. If empty array, no title
	titlefields = null;
	// the format of the title, use {0}, {1} ... {n} as placeholders. Concatenates all title fields if null
	titleformat = null;
	// names of the fields that should be rendered, in this order. All fields of the first record if null
	visiblefields = null;
	// field containing the color that should be used as the background
	bgstylefield = null;
	// field containing the color that should be used for the text
	textstylefield = null;
	// functions which format the values: "<fieldname>": function(record, value, rendererName, fieldname)
	customizers = {};
	// settings specific for the renderer: "<rendererName>": { setting: value }
	rendererSettings = {};
	// options of the rendering, see CFWQueryRendering
	options = {};

	static defaultCustomizer = FieldFormatters.createDefaultCustomizer();

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	constructor(settings) {
		Object.assign(this, settings);

		if(!Array.isArray(this.data)) { this.data = [this.data]; }
		if(typeof this.titlefields === "string") { this.titlefields = [this.titlefields]; }
		if(typeof this.visiblefields === "string") { this.visiblefields = [this.visiblefields]; }

		if(this.data.length > 0) {
			this.visiblefields ??= Object.keys(this.data[0]);
			this.titlefields ??= (this.visiblefields.length > 0) ? [this.visiblefields[0]] : Object.keys(this.data[0]).slice(0, 1);
		}
		this.visiblefields ??= [];
		this.titlefields ??= [];
	}

	/******************************************************************************************************
	 * Creates a copy with other settings.
	 ******************************************************************************************************/
	with(settings) {
		return new RenderDefinition({ ...this, ...settings });
	}

	/******************************************************************************************************
	 * Returns the settings of a renderer: the defaults, overridden by the ones of the query.
	 ******************************************************************************************************/
	getSettings(rendererName, defaults) {
		return { ...defaults, ...this.rendererSettings[rendererName] };
	}

	/******************************************************************************************************
	 * Returns the formatted value as a jQuery object.
	 ******************************************************************************************************/
	getCustomizedValue(record, fieldname, rendererName) {
		const customizer = Object.hasOwn(this.customizers, fieldname) ? this.customizers[fieldname] : RenderDefinition.defaultCustomizer;
		return customizer(record, record[fieldname], rendererName, fieldname);
	}

	/******************************************************************************************************
	 * Create the title with formatted values.
	 ******************************************************************************************************/
	getTitle(record, rendererName) {

		const title = $("<span>").addClass("cfwq-title-text");

		//-------------------------
		// Values separated by blanks
		if(RenderUtils.isNullOrEmpty(this.titleformat)) {
			this.titlefields.forEach((fieldname, index) => {
				if(index > 0) { title.append(document.createTextNode(" ")); }
				title.append(this.getCustomizedValue(record, fieldname, rendererName));
			});
			return title;
		}

		//-------------------------
		// Format: the split results in text, number, text, number ... text
		String(this.titleformat).split(/\{(\d+)\}/).forEach((part, index) => {
			if(index % 2 === 0) { title.append(document.createTextNode(part)); return; }
			const fieldname = this.titlefields[Number(part)];
			if(fieldname !== undefined) { title.append(this.getCustomizedValue(record, fieldname, rendererName)); }
		});
		return title;
	}

	/******************************************************************************************************
	 * Create the title as text, without formats.
	 ******************************************************************************************************/
	getTitleString(record) {

		const getText = fieldname => RenderUtils.isNullOrEmpty(record[fieldname]) ? "" : RenderUtils.toText(record[fieldname]);

		if(RenderUtils.isNullOrEmpty(this.titleformat)) { return this.titlefields.map(getText).join(" ").trim(); }

		return String(this.titleformat)
				.replace(/\{(\d+)\}/g, (placeholder, index) => (this.titlefields[index] === undefined) ? "" : getText(this.titlefields[index]))
				.trim();
	}

	/******************************************************************************************************
	 * Adds coloring to the element, based on the values of the fields bgstylefield and textstylefield.
	 *
	 * @param type either 'bg' | 'text' | 'border' | 'table'
	 ******************************************************************************************************/
	colorizeElement(record, element, type) {
		const field = (type === "text") ? this.textstylefield : this.bgstylefield;
		if(field !== null) { CFWColors.colorizeElement(element, record[field], type); }
	}
}
