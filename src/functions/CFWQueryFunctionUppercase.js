/**************************************************************************************************************
 * The function uppercase(): converts a text to uppercase.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionUppercase extends CFWQueryFunction {


	static NAME = "uppercase";
	static TAGS = ["strings"];
	static SUMMARY = "Turns a string into uppercase.";
	static SYNTAX = this.NAME+"(string)";
	static SYNTAX_DETAILS = "<p><b>string:&nbsp;</b>The string that should be uppercased.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// Get String
		const string = parameters.get(0).asString();

		if(string != null) {
			return QueryPartValue.newString(string.toUpperCase());
		}else {
			return QueryPartValue.newString("");
		}

	}
}
