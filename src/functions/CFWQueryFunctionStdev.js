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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionStdev extends CFWQueryFunction {

	static FUNCTION_NAME = "stdev";
	values = new ArrayList();
	sum = new BigDecimal(0).setScale(6);

	isAggregated = false;
	precision = 3;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionStdev.FUNCTION_NAME;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_AGGREGATION);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionStdev.FUNCTION_NAME+"(valueOrFieldname, includeNulls, precision, usePopulation)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to calculate standard deviation.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the average.</p>"
			 + "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included as zero in the average(Default:false).</p>"
			 + "<p><b>precision:&nbsp;</b>(Optional)Decimal precision of the result.(Default:3)</p>"
			 + "<p><b>usePopulation:&nbsp;</b>(Optional)If true use population formula, if false use sample formula.(Default: true)</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionStdev.FUNCTION_NAME+".html");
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
	addValueToAggregation(value, countNulls) {

		if(value.isNumberOrNumberString()) {
			this.values.add(value.getAsBigDecimal());
			this.sum = this.sum.add(value.getAsBigDecimal());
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
			countNulls = parameters.get(1).getAsBoolean();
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
		&& parameters.get(2).isNumberOrNumberString()) {
			this.precision = parameters.get(2).getAsInteger();
		}

		//----------------------------
		// Handle usePopulation
		let usePopulation = true;
		if(parameters.size() > 3
		&& parameters.get(3).isBoolOrBoolString()) {
			usePopulation = parameters.get(3).getAsBoolean();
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
				countNulls = parameters.get(1).getAsBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					this.addValueToAggregation(value, countNulls);
				}
				result = this.calculateStandardDeviation(usePopulation);

			}else if(param.isJsonObject()) {

				for(const entry of param.getAsJsonObject().entrySet()){
					const value = QueryPartValue.newFromJsonElement(entry.getValue());
					this.addValueToAggregation(value, countNulls);
				}
				result = this.calculateStandardDeviation(usePopulation);
			}else if(param.isNumberOrNumberString()) {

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
