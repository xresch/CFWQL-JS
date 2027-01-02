/**************************************************************************************************************
 * The function countif(): counts how many times a condition is true. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionCountIf extends CFWQueryFunction {

	static FUNCTION_NAME = "countif";
	static TAGS = ["math", "aggregation"];

	count = 0;
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionCountIf.FUNCTION_NAME+"(condition)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create counts based on conditions.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>condition:&nbsp;</b>(Optional)An expression, if evaluates to true, increase count by one.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return true;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		const paramCount = parameters.size();
		if(paramCount === 0) {
			this.count++;
			return;
		}

		let doCount = true;
		if(paramCount >= 1) {
			doCount = parameters.get(0).getAsBoolean();
		}

		if(doCount) {
			this.count++;
		}

	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		let result = QueryPartValue.newNull();
		if(this.isAggregated) {
			result = QueryPartValue.newNumber(this.count);
		}else {
			if(parameters.size() > 0) {
				const doCount = parameters.get(0).getAsBoolean();
				if(doCount) {
					this.count++;
				}
			}else {
				this.count++;
			}

		}

		return QueryPartValue.newNumber(this.count);
	}
}
