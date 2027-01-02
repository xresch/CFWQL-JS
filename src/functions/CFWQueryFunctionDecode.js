/**************************************************************************************************************
 * The function decode(): decodes a text that was encoded for the address of a website.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";

export class CFWQueryFunctionDecode extends CFWQueryFunction {


	static FUNCTION_NAME = "decode";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionDecode.FUNCTION_NAME+"(stringToDecode)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Decodes URI entities in a string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringToDecode:&nbsp;</b>The string that should be decoded.</p>"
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
		const stringToEncode = parameters.get(0).getAsString();

		if(stringToEncode == null) {
			return QueryPartValue.newString("");
		}else {
			return QueryPartValue.newString(
					CFW.HTTP.decode(stringToEncode)
				);
		}

	}
}
