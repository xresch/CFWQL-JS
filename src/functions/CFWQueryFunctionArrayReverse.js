/**************************************************************************************************************
 * The function arrayReverse(): creates a new array with the values in reversed order.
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

export class CFWQueryFunctionArrayReverse extends CFWQueryFunction {


	static NAME = "arrayReverse";
	static TAGS = ["arrays"];
	static SUMMARY = "Creates and returns a new array with the order of the elements reversed.";
	static SYNTAX = this.NAME+"(arrayOrFieldname)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The array that should be reversed.</li>"
		+"</ul>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const result = new JsonArray();


		//----------------------------------
		// Concat Arrays
		if(parameters.size() > 0) {

			//----------------------------
			// Get First Param
			const firstParam = parameters.get(0);

			if( ! firstParam.isJsonArray()) {
				return firstParam;
			} else {


				//----------------------------
				// Reverse Array
				const original = firstParam.asArray();

				for(let i = original.size()-1; i >= 0; i-- ) {
					result.add(original.get(i));
				}
			}


		}

		//----------------------------------
		// Return result
		return QueryPartValue.ofJson(result);

	}
}
