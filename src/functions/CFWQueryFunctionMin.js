/**************************************************************************************************************
 * The function min(): finds the lowest value. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionMin extends CFWQueryFunction {

	static TAGS = ["aggregation"];
	static SUMMARY = "Aggregation function to find the minimum value.";
	static SYNTAX = "min(valueOrFieldname)";
	static SYNTAX_DETAILS = "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</p>";

	min = null;
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "min";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	canAggregate() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addValueToAggregation(value) {

		if(value.isNumeric()) {

			const decimal = value.asDecimal();

			if(this.min == null ) {
				this.min = decimal;
			}else if(decimal != null) {
				this.min = this.min.min(decimal);
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getMinimum() {

		const result = QueryPartValue.newNumber(this.min);

		//reset aggregation
		this.min = null;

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
			return this.getMinimum();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.ofJson(array.get(i));
					this.addValueToAggregation(value);
				}
				return this.getMinimum();

			}else if(param.isJsonObject()) {

				for(const entry of param.asObject().entrySet()){
					const value = QueryPartValue.ofJson(entry.getValue());
					this.addValueToAggregation(value);
				}
				return this.getMinimum();
			}else if(param.isNumeric()) {

				this.addValueToAggregation(param);
				return this.getMinimum();
			}


		}

		//reset and return null in all other cases
		this.min = null;
		return QueryPartValue.newNull();

	}
}
