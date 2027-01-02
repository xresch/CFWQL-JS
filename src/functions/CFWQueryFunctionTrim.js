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


	static FUNCTION_NAME = "trim";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionTrim.FUNCTION_NAME+"(stringToTrim)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Removes white spaces from the start and end of a string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringToTrim:&nbsp;</b>The string that should be trimmed.</p>"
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
		const stringToTrim = parameters.get(0).getAsString();

		if(stringToTrim != null) {
			return QueryPartValue.newString(stringToTrim.trim());
		}else {
			return QueryPartValue.newString("");
		}

	}
}
