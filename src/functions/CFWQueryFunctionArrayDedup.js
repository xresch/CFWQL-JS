/**************************************************************************************************************
 * The function arrayDedup(): creates a new array without duplicated values.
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
import { HashSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionArrayDedup extends CFWQueryFunction {


	static FUNCTION_NAME = "arrayDedup";
	static TAGS = ["arrays"];


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArrayDedup.FUNCTION_NAME+"(arrayOrFieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates and returns a new array with the values being deduplicated.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The array that should be deduplicated.</li>"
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
		if(parameters.size() > 0) {

			//----------------------------
			// Get First Param
			const firstParam = parameters.get(0);

			if( ! firstParam.isJsonArray()) {
				return firstParam;
			} else {


				//----------------------------
				// Reverse Array
				const original = firstParam.getAsJsonArray();

				const encounters = new HashSet();
				for(let i = 0; i < original.size(); i++ ) {
					const element = original.get(i);
					const stringified = element.toString(); // check if value was already encountered, strings will be in "", so 3 and "3" will not be the same

					if( ! encounters.contains(stringified) ) {
						encounters.add(stringified);
						result.add(element);
					}

				}
			}


		}

		//----------------------------------
		// Return result
		return QueryPartValue.newFromJsonElement(result);

	}
}
