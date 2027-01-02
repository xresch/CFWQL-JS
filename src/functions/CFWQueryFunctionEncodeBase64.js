/**************************************************************************************************************
 * The function encodeBase64(): converts text into Base64.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { Base64 } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionEncodeBase64 extends CFWQueryFunction {


	static FUNCTION_NAME = "encodeBase64";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionEncodeBase64.FUNCTION_NAME+"(stringToEncode)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Encodes a string to Base64.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>stringToEncode:&nbsp;</b>The string that should be encoded.</p>"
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
					Base64.getUrlEncoder().encodeToString(stringToEncode)
				);
		}

	}
}
