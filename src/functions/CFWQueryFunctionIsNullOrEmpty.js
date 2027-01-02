/**************************************************************************************************************
 * The function isnullorempty(): checks if a value is null or an empty text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIsNullOrEmpty extends CFWQueryFunction {


	static FUNCTION_NAME = "isnullorempty";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIsNullOrEmpty.FUNCTION_NAME+"(valueOrFieldname)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Checks if the value is null or an empty string(string with length 0).";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The value or field that should be checked.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 1) {

			const value = parameters.get(0);
			return QueryPartValue.newBoolean( value.isNullOrEmptyString() );
		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
