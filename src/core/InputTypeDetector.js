/**************************************************************************************************************
 * Tries to determine if a text is JSON, XML or CSV. Used by the source direct for as=auto.
 *
 * A type is only returned if the whole text fits. It never adds messages and never throws an exception.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryStringParserType } from "./_CFWQueryCommonStringParser.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { Scanner } from "../runtime/java/JavaUtils.js";
import { XRCSV } from "../runtime/ported/XRCSV.js";

export class InputTypeDetector {

	/******************************************************************************************************
	 * @param text the text to check
	 * @param csvSeparator the separator used for CSV
	 * @return CFWQueryStringParserType json, xml or csv, or null if it is none of them
	 ******************************************************************************************************/
	static detect(text, csvSeparator) {

		const trimmed = text.trim();

		// The first character decides. Otherwise, multiple lines of JSON with commas would be handled as CSV.
		if(/^[{[]/.test(trimmed)) { return InputTypeDetector.isJson(trimmed) ? CFWQueryStringParserType.json : null; }
		if(trimmed.startsWith("<")) { return CFW.XML.isWellFormed(trimmed) ? CFWQueryStringParserType.xml : null; }

		return InputTypeDetector.isCSV(trimmed, csvSeparator) ? CFWQueryStringParserType.csv : null;
	}

	/******************************************************************************************************
	 * Returns true if the text is a JSON object or array.
	 ******************************************************************************************************/
	static isJson(text) {

		try {
			JSON.parse(text);
			return true;
		}catch(e) { /* might still be JSON the tolerant parser can read, like {name: 'Juno'} */ }

		try {
			const element = CFW.JSON.fromJson(text);
			// for the tolerant parser, a text like "[INFO]" is an array too
			return element.isJsonObject() || [...element.getAsJsonArray()].some(value => value.isJsonObject());
		}catch(e) {
			return false;
		}
	}

	/******************************************************************************************************
	 * Returns true if there is a header with at least two different names, at least one record, and if all
	 * records have the same number of values as the header.
	 ******************************************************************************************************/
	static isCSV(text, separator) {

		if(!separator) { return false; }

		const scanner = new Scanner(text);
		const header = [...XRCSV.splitCSVQuotesAware(separator, scanner.nextLine())];
		if(header.length < 2
		|| header.some(name => name == null || name === "")
		|| new Set(header).size !== header.length) {
			return false;
		}

		// blanks at the end of a line are ignored, with a separator like tab the last values can be missing
		const canBeShorter = (separator.trim() === "");

		let recordCount = 0;
		while(scanner.hasNext()) {
			const line = scanner.nextLine();
			if(line.trim() === "") { continue; }

			const valueCount = XRCSV.splitCSVQuotesAware(separator, line).size();
			if(valueCount > header.length || (valueCount < header.length && !canBeShorter)) { return false; }
			recordCount++;
		}

		return recordCount > 0;
	}

}
