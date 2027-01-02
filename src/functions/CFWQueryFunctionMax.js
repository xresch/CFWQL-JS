/**************************************************************************************************************
 * The function max(): finds the highest value. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionMax extends CFWQueryFunction {

	static FUNCTION_NAME = "max";
	static TAGS = ["aggregation"];

	max = null;
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionMax.FUNCTION_NAME+"(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to find the maximum value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</p>"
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
	addValueToAggregation(value) {

		if(value.isNumberOrNumberString()) {

			const decimal = value.getAsBigDecimal();

			if(this.max == null ) {
				this.max = decimal;
			}else if(decimal != null) {
				this.max = this.max.max(decimal);
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getMaximum() {

		const result = QueryPartValue.newNumber(this.max);

		//reset aggregation
		this.max = null;

		return result;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return;
		}

		const value = parameters.get(0);

		this.addValueToAggregation(value);

	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.isAggregated) {
			return this.getMaximum();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					this.addValueToAggregation(value);
				}
				return this.getMaximum();

			}else if(param.isJsonObject()) {

				for(const entry of param.getAsJsonObject().entrySet()){
					const value = QueryPartValue.newFromJsonElement(entry.getValue());
					this.addValueToAggregation(value);
				}
				return this.getMaximum();
			}else if(param.isNumberOrNumberString()) {

				this.addValueToAggregation(param);
				return this.getMaximum();
			}


		}

		//reset and return null in all other cases
		this.max = null;
		return QueryPartValue.newNull();
	}
}
