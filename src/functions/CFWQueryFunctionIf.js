/**************************************************************************************************************
 * The function if(): returns one of two values, depending on a condition.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIf extends CFWQueryFunction {


	static FUNCTION_NAME = "if";
	static TAGS = ["coding"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIf.FUNCTION_NAME+"(condition, trueValue, falseValue)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Evaluates the condition, returns the respective value for true or false.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>condition:&nbsp;</b>The condition to evaluate for the if-statement.</li>"
			  +"<li><b>trueValue:&nbsp;</b>The value to return if the condition is true.</li>"
			  +"<li><b>falseValue:&nbsp;</b>The value to return if the condition is false.</li>"
			  +"</ul>"
			;
	}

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

			//----------------------------
			// Condition
			let condition = unevalParams.get(0);

			if(condition instanceof QueryPartValue) {
				condition = (condition).convertFieldnameToFieldvalue(object);
			}

			//----------------------------
			// True False Parts
			let trueValue = unevalParams.get(1);
			let falseValue = (unevalParams.size() >= 3) ? unevalParams.get(2) : QueryPartValue.newString("");

			if(condition.determineValue(object).getAsBoolean()) {

				//---------------------
				// Return True Value
				if(trueValue instanceof QueryPartValue) {
					trueValue = trueValue.convertFieldnameToFieldvalue(object);
				}
				return trueValue.determineValue(object);
			}else {
				//---------------------
				// Return False Value
				if(falseValue instanceof QueryPartValue) {
					falseValue = falseValue.convertFieldnameToFieldvalue(object);
				}
				return falseValue.determineValue(object);
			}
		}

		//----------------------------------
		// Return empty string if not enough params
		return QueryPartValue.newNull();

	}
}
