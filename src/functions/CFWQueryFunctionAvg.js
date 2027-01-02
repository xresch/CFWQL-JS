/**************************************************************************************************************
 * The function avg(): calculates the average. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";

export class CFWQueryFunctionAvg extends CFWQueryFunction {

	static NAME = "avg";
	static TAGS = ["math", "aggregation"];
	static SUMMARY = "Aggregation function to create average.";
	static SYNTAX = this.NAME+"(valueOrFieldname, includeNulls, precision)";
	static SYNTAX_DETAILS =
		 "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the average.</p>"
		+ "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included in the average(Default:false).</p>"
		+ "<p><b>precision:&nbsp;</b>(Optional)Decimal precision of the result.(Default:3)</p>";

	count = 0;
	sum = new BigDecimal(0);

	isAggregated = false;
	precision = 3;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	canAggregate() {
		return true;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addValueToAggregation(value, countNulls) {

		if(value.isNumeric()) {
			this.count++;
			this.sum = this.sum.add(value.asDecimal());
		}else if(countNulls && value.isNull()) {
			this.count++;
			// sum + 0
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	calculateAverage() {

		if(this.count === 0) {
			return QueryPartValue.newNull();
		}

		const average = this.sum.divide(new BigDecimal(this.count), this.precision, RoundingMode.HALF_UP);

		//reset values when calculation is done
		this.count = 0;
		this.sum = new BigDecimal(0);
		return QueryPartValue.newNumber(average);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		const value = parameters.get(0);
		let countNulls = false;
		if(parameters.size() > 1) {
			countNulls = parameters.get(1).asBoolean();
		}

		if(parameters.size() > 2
		&& parameters.get(2).isNumeric()) {
			this.precision = parameters.get(2).asInteger();
		}

		this.addValueToAggregation(value, countNulls);

	}


	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {


		if(this.isAggregated) {
			return this.calculateAverage();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);
			let countNulls = false;
			if(parameters.size() > 1) {
				countNulls = parameters.get(1).asBoolean();
			}

			if(parameters.size() > 2
			&& parameters.get(2).isNumeric()) {
				this.precision = parameters.get(2).asInteger();
			}

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.ofJson(array.get(i));
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculateAverage();

			}else if(param.isJsonObject()) {

				for(const entry of param.asObject().entrySet()){
					const value = QueryPartValue.ofJson(entry.getValue());
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculateAverage();
			}else if(param.isNumeric()) {

				this.addValueToAggregation(param, countNulls);
				return this.calculateAverage();
			}


		}

		//return null in all other cases
		return QueryPartValue.newNull();
	}
}
