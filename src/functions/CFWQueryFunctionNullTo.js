/**************************************************************************************************************
 * The function nullto(): returns the value, or another one if it is null.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionNullTo extends CFWQueryFunction {


	static FUNCTION_NAME = "nullto";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionNullTo.FUNCTION_NAME+"(fieldname, valueForNulls)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the value, if it is null sets it to another value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b>The field which null values should be manipulated.</p>"
			  +"<p><b>valueForNulls:&nbsp;</b>The value that should be used for null values.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 2) {

			const value = parameters.get(0);
			const valueForNulls = parameters.get(1);

			if(value.isNull()) {
				return valueForNulls;
			}else {
				return value;
			}
		}

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// parameters.size() == 1
		return parameters.get(0);

	}
}
