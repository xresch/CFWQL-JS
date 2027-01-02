/**************************************************************************************************************
 * The version of CFWQuery, is part of the names of the files in the folder dist. To change it, edit "version" in
 * package.json and execute "npm run build".
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import fs from "node:fs";

export const VERSION = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

if(!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(VERSION)) {
	throw new Error("The version in package.json has to be like 1.0.0 or 1.0.0-beta, but is: "+VERSION);
}

/** Adds the version to the name of a file: "dist/cfwquery-core.min.js" >> "dist/cfwquery-core-1.0.0.min.js" */
export function addVersion(file) {
	return file.replace(/(cfwquery(?:-[a-z]+)?)(?=(?:\.min)?\.(?:js|css)(?:\.map)?$)/, "$1-"+VERSION);
}

/** Replaces the version in all names of files in a text, like in <script src="dist/cfwquery-core-1.0.0.min.js">. */
export function updateVersion(text) {
	return text.replace(/(cfwquery(?:-[a-z]+)?-)\d+\.\d+\.\d+(?:-[\w.]+?)?(?=(?:\.min)?\.(?:js|css)\b)/g, "$1"+VERSION);
}
