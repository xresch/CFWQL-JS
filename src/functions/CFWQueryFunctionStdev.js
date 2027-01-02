/**************************************************************************************************************
 * The function stdev(): calculates the standard deviation. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionStdev extends CFWQueryFunction {

	static NAME = "stdev";
	static TAGS = ["aggregation"];
	static SUMMARY = "Aggregation function to calculate standard deviation.";
	static SYNTAX = this.NAME+"(valueOrFieldname, includeNulls, precision, usePopulation)";
	static SYNTAX_DETAILS =
		 "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the average.</p>"
		+ "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included as zero in the average(Default:false).</p>"
		+ "<p><b>precision:&nbsp;</b>(Optional)Decimal precision of the result.(Default:3)</p>"
		+ "<p><b>usePopulation:&nbsp;</b>(Optional)If true use population formula, if false use sample formula.(Default: true)</p>";

	values = new ArrayList();
	sum = new BigDecimal(0).setScale(6);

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
			this.values.add(value.asDecimal());
			this.sum = this.sum.add(value.asDecimal());
		}else if(countNulls && value.isNull()) {
			this.values.add(BigDecimal.ZERO);
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	calculateStandardDeviation(usePopulation) {

		const standardDeviation = CFW.Math.bigStdev(this.values, usePopulation, this.precision);

		//reset values when calculation is done
		this.values.clear();
		this.sum = BigDecimal.ZERO.setScale(6);
		return standardDeviation;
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

		this.addValueToAggregation(value, countNulls);

	}


	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------
		// Handle Precision
		if(parameters.size() > 2
		&& parameters.get(2).isNumeric()) {
			this.precision = parameters.get(2).asInteger();
		}

		//----------------------------
		// Handle usePopulation
		let usePopulation = true;
		if(parameters.size() > 3
		&& parameters.get(3).isBoolLike()) {
			usePopulation = parameters.get(3).asBoolean();
		}


		let result = BigDecimal.ZERO;
		if(this.isAggregated) {
			result = this.calculateStandardDeviation(usePopulation);
		}else if(parameters.size() === 0) {
			result = null;
		}else {

			const param = parameters.get(0);
			let countNulls = false;
			if(parameters.size() > 1) {
				countNulls = parameters.get(1).asBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.ofJson(array.get(i));
					this.addValueToAggregation(value, countNulls);
				}
				result = this.calculateStandardDeviation(usePopulation);

			}else if(param.isJsonObject()) {

				for(const entry of param.asObject().entrySet()){
					const value = QueryPartValue.ofJson(entry.getValue());
					this.addValueToAggregation(value, countNulls);
				}
				result = this.calculateStandardDeviation(usePopulation);
			}else if(param.isNumeric()) {

				this.addValueToAggregation(param, countNulls);
				result = this.calculateStandardDeviation(usePopulation);
			}

		}

		//----------------------------
		// Return Value
		if(result == null) {
			return QueryPartValue.newNull();
		}else {
			return QueryPartValue.newNumber(result.setScale(this.precision, RoundingMode.HALF_UP));
		}
	}
}
