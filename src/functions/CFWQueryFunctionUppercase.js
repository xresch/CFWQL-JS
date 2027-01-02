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


	static FUNCTION_NAME = "uppercase";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionUppercase.FUNCTION_NAME+"(string)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Turns a string into uppercase.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>string:&nbsp;</b>The string that should be uppercased.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// Get String
		const string = parameters.get(0).getAsString();

		if(string != null) {
			return QueryPartValue.newString(string.toUpperCase());
		}else {
			return QueryPartValue.newString("");
		}

	}
}
