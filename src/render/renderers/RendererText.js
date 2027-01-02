/**************************************************************************************************************
 * The formats csv, json, xml and texttable. All of them show the original values, without formats.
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

/** Converts a value to a text without line breaks. */
function toLine(value) {
	if(value === null || value === undefined) { return ""; }
	if(typeof value === "object") { return JSON.stringify(value); }
	return String(value).replaceAll("\n", "\\n").replaceAll("\r", "\\r");
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function createCSV(renderDef) {

	const settings = renderDef.getSettings("csv", {
		// the delimiter for the csv
		delimiter: ","
	});

	const toRow = values => values.map(value => '"'+value.replaceAll('"', '""')+'"').join(String(settings.delimiter))+"\r\n";

	return toRow(renderDef.visiblefields)
			+renderDef.data.map(record => toRow(renderDef.visiblefields.map(name => toLine(record[name])))).join("");
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function createJSON(renderDef) { return JSON.stringify(renderDef.data, null, 2); }

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function createXML(renderDef) {

	const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

	// names of fields can contain characters that are not allowed for the name of an element
	const toTag = name => {
		const tag = name.replace(/[^\p{L}\p{N}_.-]/gu, "_");
		return /^[\p{L}_]/u.test(tag) ? tag : "_"+tag;
	};

	let xml = "<data>\r\n";
	for(const record of renderDef.data) {
		xml += "<record>\r\n";
		for(const name of renderDef.visiblefields) {
			const value = record[name];
			const text = (value === null || value === undefined) ? "" : RenderUtils.toText(value);
			xml += "\t<"+toTag(name)+">"+escape(text)+"</"+toTag(name)+">\r\n";
		}
		xml += "</record>\r\n";
	}
	return xml+"</data>\r\n";
}

/**************************************************************************************************************
 *
 **************************************************************************************************************/
export function createTextTable(renderDef) {

	const settings = renderDef.getSettings("texttable", {
		// Max column width in number of characters
		maxwidth: 150
	});
	const maxWidth = Math.max(6, Math.trunc(Number(settings.maxwidth)) || 150);

	const fieldnames = renderDef.visiblefields;
	const shorten = text => (text.length <= maxWidth) ? text : text.substring(0, maxWidth - 5)+"[...]";
	const rows = [fieldnames, ...renderDef.data.map(record => fieldnames.map(name => toLine(record[name]).replaceAll("\t", "\\t")))]
						.map(row => row.map(shorten));

	const widths = fieldnames.map((name, index) => rows.reduce((max, row) => Math.max(max, row[index].length), 0));
	const line = "+"+widths.map(width => "-".repeat(width + 2)+"+").join("")+"\r\n";

	// numbers are aligned to the right
	const toRow = row => "|"+row.map((text, index) => {
		const isNumber = text.trim() !== "" && !Number.isNaN(Number(text));
		return " "+(isNumber ? text.padStart(widths[index]) : text.padEnd(widths[index]))+" |";
	}).join("")+"\r\n";

	return line+toRow(rows[0])+line.replaceAll("+", "|")+rows.slice(1).map(toRow).join("")+line;
}

/** Also used by the download button: name of the renderer >> label, file extension and function */
export const TEXT_FORMATS = {
	  csv: { label: "CSV", extension: "csv", create: createCSV }
	, json: { label: "JSON", extension: "json", create: createJSON }
	, xml: { label: "XML", extension: "xml", create: createXML }
	, texttable: { label: "Text Table", extension: "txt", create: createTextTable }
};

for(const [name, format] of Object.entries(TEXT_FORMATS)) {
	RendererRegistry.register(name, format.label, renderDef => {
		const code = $("<code>").text(format.create(renderDef));
		return $("<pre>").addClass("cfwq-pre").append(code).on("dblclick", () => RenderUtils.selectContent(code[0]));
	});
}
