/**************************************************************************************************************
 * The function nullif(): returns null if both values are equal, otherwise the first one.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionNullIf extends CFWQueryFunction {


	static FUNCTION_NAME = "nullif";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionNullIf.FUNCTION_NAME+"(value, compareTo)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns null if both arguments are equal, else returns the first argument.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>value:&nbsp;</b>The values that should be checked.</li>"
			  +"<li><b>compareTo:&nbsp;</b>The value the first argument should be compared to.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param

		if(parameters.size() >= 2) {

			const value  = parameters.get(0);
			const compareTo  = parameters.get(1);

			if(value.equalsIgnoreType(compareTo)) {
				return QueryPartValue.newNull();
			}else {
				return value;
			}

		}

		//----------------------------------
		// Return empty string if not enough params
		// or nothing matched
		return QueryPartValue.newNull();

	}
}
