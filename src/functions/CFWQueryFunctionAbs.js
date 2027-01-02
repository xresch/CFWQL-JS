/**************************************************************************************************************
 * The function abs(): returns the absolute value of a number.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionAbs extends CFWQueryFunction {


	static FUNCTION_NAME = "abs";
	static TAGS = ["math"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionAbs.FUNCTION_NAME+"(number)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the absolute value of a number.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>number:&nbsp;</b>The number you want the absolute value for.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNumber(0);
		}

		const initialValue = parameters.get(0);

		if(initialValue.isNumberOrNumberString()) {

			return QueryPartValue.newNumber(
					initialValue.getAsBigDecimal().abs()
				);
		}

		// return empty in other cases
		return QueryPartValue.newNumber(0);
	}
}
