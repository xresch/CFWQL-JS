/**************************************************************************************************************
 * The function ceil(): rounds a number up.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { RoundingMode } from "../runtime/java/BigDecimal.js";

export class CFWQueryFunctionCeil extends CFWQueryFunction {


	static FUNCTION_NAME = "ceil";
	static TAGS = ["math"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionCeil.FUNCTION_NAME+"(number)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the number rounded up to the next integer.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>number:&nbsp;</b>The value that should be rounded.</li>"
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
					initialValue.getAsBigDecimal().setScale(0, RoundingMode.CEILING)
				);
		}

		// return empty in other cases
		return QueryPartValue.newNumber(0);
	}
}
