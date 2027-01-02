/**************************************************************************************************************
 * The function decodeBase64(): converts Base64 into text.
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

export class CFWQueryFunctionDecodeBase64 extends CFWQueryFunction {


	static FUNCTION_NAME = "decodeBase64";
	static TAGS = ["strings"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionDecodeBase64.FUNCTION_NAME+"(stringToDecode)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Decodes Base64 values int a plaintext string.";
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
		const stringToDecode = parameters.get(0).getAsString();

		if(stringToDecode == null) {
			return QueryPartValue.newString("");
		}else {
			return QueryPartValue.newString(
					Base64.getDecoder().decode(stringToDecode)
				);
		}

	}
}
