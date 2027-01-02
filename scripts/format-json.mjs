/**************************************************************************************************************
 * Formats JSON for people: short objects and lists are on one line, long ones have an empty line between their
 * entries.
 *
 *   npm run format:lock                                    package-lock.json, after it was changed by npm
 *   node scripts/format-json.mjs <file> [<file> ...]       any other files
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAX_LENGTH = 110;
const TAB_LENGTH = 4;

const isContainer = value => typeof value === "object" && value !== null;

/*****************************************************************************************************
 * Returns everything on one line, for example: { "name": "sort", "aliases": ["order", "by"] }
 *****************************************************************************************************/
function formatOneLine(value) {
	if(!isContainer(value)) { return JSON.stringify(value); }
	if(Array.isArray(value)) { return "["+value.map(formatOneLine).join(", ")+"]"; }

	const entries = Object.entries(value).map(([key, entry]) => JSON.stringify(key)+": "+formatOneLine(entry));
	return (entries.length === 0) ? "{}" : "{ "+entries.join(", ")+" }";
}

/*****************************************************************************************************
 * Writes as many values on a line as there is space for. Every value except the last one ends with a
 * comma.
 *****************************************************************************************************/
function fillLines(values, maxLength) {
	const lines = [];
	let line = "";
	for(const value of values) {
		if(line !== "" && line.length + 1 + value.length > maxLength) {
			lines.push(line);
			line = "";
		}
		line += (line === "" ? "" : " ")+value;
	}
	lines.push(line);
	return lines;
}

/*****************************************************************************************************
 * Returns the text for any value.
 *
 * @param level how many tabs are in front of the value
 * @param prefix length of the text that is on the same line in front of the value
 *****************************************************************************************************/
export function formatJson(value, level = 0, prefix = 0) {

	//-------------------------------------------
	// Short values
	const oneLine = formatOneLine(value);
	const isShort = level*TAB_LENGTH + prefix + oneLine.length <= MAX_LENGTH;
	if(!isContainer(value) || (isShort && level > 0)) { return oneLine; }

	const tabs = "\t".repeat(level + 1);
	const isArray = Array.isArray(value);
	const [start, end] = isArray ? ["[", "]"] : ["{", "}"];
	const wrap = content => start+"\n"+content+"\n"+"\t".repeat(level)+end;

	//-------------------------------------------
	// Lists of texts and numbers
	if(isArray && !value.some(isContainer)) {
		const texts = value.map((entry, index) => JSON.stringify(entry)+(index < value.length-1 ? "," : ""));
		const lines = fillLines(texts, MAX_LENGTH - (level + 1)*TAB_LENGTH);
		return wrap(lines.map(line => tabs+line).join("\n"));
	}

	//-------------------------------------------
	// Objects, and lists of objects
	const entries = isArray
		? value.map(entry => formatJson(entry, level + 1))
		: Object.entries(value).map(([key, entry]) => {
			const name = JSON.stringify(key)+": ";
			return name+formatJson(entry, level + 1, name.length);
		});
	const areAllLong = entries.every(entry => entry.includes("\n"));
	return wrap(entries.map(entry => tabs+entry).join(areAllLong ? ",\n\n" : ",\n"));
}

/*****************************************************************************************************
 * Formats a file. Only the spaces and line breaks are changed.
 *****************************************************************************************************/
function formatFile(file) {
	const content = JSON.parse(fs.readFileSync(file, "utf8"));
	const text = formatJson(content)+"\n";
	if(JSON.stringify(JSON.parse(text)) !== JSON.stringify(content)) { throw new Error("The content of "+file+" would change."); }

	fs.writeFileSync(file, text);
	console.log(file+": "+text.split("\n").length+" lines");
}

// only if this file is executed, not if it is imported
if(process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	process.argv.slice(2).forEach(formatFile);
}
