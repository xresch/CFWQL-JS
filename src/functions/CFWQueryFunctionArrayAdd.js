/**************************************************************************************************************
 * The function arrayAdd(): adds values to an array. The original array is changed.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionArrayAdd extends CFWQueryFunction {


	static FUNCTION_NAME = "arrayAdd";
	static TAGS = ["arrays"];


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArrayAdd.FUNCTION_NAME+"(valueOrFieldname, addThis, addThis, ...)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Adds values to an array(modifies the original) and also returns the array.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The array the value should be added to.</li>"
			  +"<li><b>addThis:&nbsp;</b>The values that should be added.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Check has parameters
		if(parameters.size() === 0) {
			return  QueryPartValue.newNull();
		}

		//----------------------------------
		// Get Array
		let array;

		const arrayValue = parameters.get(0);
		array = arrayValue.getAsJsonArray();

		//----------------------------------
		// Concat Arrays
		if(parameters.size() > 1) {

			for(let i = 1; i < parameters.size(); i++ ) {
				array.add(parameters.get(i).getAsJsonElement());
			}

		}

		//----------------------------------
		// Return result
		return QueryPartValue.newFromJsonElement(array);

	}
}
