/**************************************************************************************************************
 * The function arrayConcat(): creates a new array with the values of all given arrays.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonArray } from "../runtime/gson/Gson.js";

export class CFWQueryFunctionArrayConcat extends CFWQueryFunction {


	static FUNCTION_NAME = "arrayConcat";
	static TAGS = ["arrays"];


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArrayConcat.FUNCTION_NAME+"(valueOrFieldname, valueOrFieldname, ...)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates a new array that contains all the values of the given arrays. Non-array values are added too.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The array, value or fieldname that should be concatenated.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const result = new JsonArray();

		//----------------------------------
		// Concat Arrays
		if(parameters.size() >= 1) {

			for(const value of parameters) {
				if(value.isJsonArray()) {
					result.addAll(value.getAsJsonArray());
				}else {
					result.add(value.getAsJsonElement());
				}
			}

		}

		//----------------------------------
		// Return result
		return QueryPartValue.newFromJsonElement(result);

	}
}
