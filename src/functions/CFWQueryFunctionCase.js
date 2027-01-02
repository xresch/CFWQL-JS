/**************************************************************************************************************
 * The function case(): returns the value that follows the first condition that is true.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionCase extends CFWQueryFunction {


	static NAME = "case";
	static TAGS = ["coding"];
	static SUMMARY = "Evaluates the conditions, returns the value next to the matching condition.";
	static SYNTAX = this.NAME+"(condition1, value1, condition2, value2, ...)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>condition:&nbsp;</b>The condition to evaluate for the case-statement.</li>"
		+"<li><b>trueValue:&nbsp;</b>The value to return if the condition is true.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	doPreEvaluate() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param

		if(unevalParams.size() >= 2) {

			for(let i = 0; i < unevalParams.size(); i++) {

				//----------------------------------
				// Condition

				let condition = unevalParams.get(i);

				if(condition instanceof QueryPartValue) {
					condition = (condition).convertFieldnameToFieldvalue(object);
				}

				if(condition.determineValue(object).asBoolean()) {

					if(i++ < unevalParams.size()) {
						//---------------------
						// Return True Value
						let trueValue = unevalParams.get(i);
						if(trueValue instanceof QueryPartValue) {
							trueValue = trueValue.convertFieldnameToFieldvalue(object);
						}
						return trueValue.determineValue(object);

					}else {
						break; //not enough parameters
					}
				}else {
					i++;
				}
			}
		}

		//----------------------------------
		// Return empty string if not enough params
		// or nothing matched
		return QueryPartValue.newNull();

	}
}
