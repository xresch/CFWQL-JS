/**************************************************************************************************************
 * Counterpart of the class CFWParameter of the Java project, limited to the substitution of parameters.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWJson } from "./CFWJson.js";

export class CFWParameter {

	/******************************************************************************************************
	 * Replaces the placeholders $name$ with the values of the parameters.
	 *
	 * @param string the text with placeholders
	 * @param parameters JsonObject with the values
	 * @param doEscape true if the values should be escaped to be used inside of a JSON string
	 ******************************************************************************************************/
	static substituteInString(string, parameters, doEscape) {

		if(parameters == null || !parameters.isJsonObject() || string == null || !string.includes("$")) { return string; }

		for(const entry of parameters.entrySet()) {
			let value = CFWJson.toString(entry.getValue());
			if(doEscape) { value = CFWJson.escapeString(value); }

			// Deviation: Java uses the name as regular expression and handles "$" and "\" in the value as
			// special characters, which breaks regular expressions passed as parameters.
			string = string.replaceAll("$"+entry.getKey()+"$", () => value);
		}
		return string;
	}
}
