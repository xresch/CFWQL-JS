/**************************************************************************************************************
 * The function isnumber(): checks if a value is a number.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIsNumber extends CFWQueryFunction {


	static FUNCTION_NAME = "isnumber";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIsNumber.FUNCTION_NAME+"(valueOrFieldname, allowStrings)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns true if the value is a number, false otherwise.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The value or field that should be checked.</li>"
			  +"<li><b>allowStrings:&nbsp;</b>(true) If set to false, if the value is of type string will return false even if the string is a number. (Default: true)</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		//
		if(parameters.size() >= 1) {

			const value = parameters.get(0);

			let allowStrings = true;

			if(parameters.size() >= 2) {
				allowStrings = parameters.get(1).getAsBoolean();
			}

			if(allowStrings) {
				return QueryPartValue.newBoolean( value.isNumberOrNumberString() );
			}else {
				return QueryPartValue.newBoolean( value.isNumber() );
			}
		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
