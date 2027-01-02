/**************************************************************************************************************
 * The function trim(): removes the spaces at the start and the end of a text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionTrim extends CFWQueryFunction {


	static NAME = "trim";
	static TAGS = ["strings"];
	static SUMMARY = "Removes white spaces from the start and end of a string.";
	static SYNTAX = this.NAME+"(stringToTrim)";
	static SYNTAX_DETAILS = "<p><b>stringToTrim:&nbsp;</b>The string that should be trimmed.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// Get String
		const stringToTrim = parameters.get(0).asString();

		if(stringToTrim != null) {
			return QueryPartValue.newString(stringToTrim.trim());
		}else {
			return QueryPartValue.newString("");
		}

	}
}
