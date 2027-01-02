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


	static NAME = "abs";
	static TAGS = ["math"];
	static SUMMARY = "Returns the absolute value of a number.";
	static SYNTAX = this.NAME+"(number)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>number:&nbsp;</b>The number you want the absolute value for.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNumber(0);
		}

		const initialValue = parameters.get(0);

		if(initialValue.isNumeric()) {

			return QueryPartValue.newNumber(
					initialValue.asDecimal().abs()
				);
		}

		// return empty in other cases
		return QueryPartValue.newNumber(0);
	}
}
