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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { BigDecimal, RoundingMode } from "../runtime/java/BigDecimal.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionAvg extends CFWQueryFunction {

	static FUNCTION_NAME = "avg";
	count = 0;
	sum = new BigDecimal(0);

	isAggregated = false;
	precision = 3;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionAvg.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_MATH);
		tags.add(_CFWQueryCommon.TAG_AGGREGATION);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionAvg.FUNCTION_NAME+"(valueOrFieldname, includeNulls, precision)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create average.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the average.</p>"
			 + "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included in the average(Default:false).</p>"
			 + "<p><b>precision:&nbsp;</b>(Optional)Decimal precision of the result.(Default:3)</p>"
			 ;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionAvg.FUNCTION_NAME+".html");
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
			this.count++;
			this.sum = this.sum.add(value.getAsBigDecimal());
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
			countNulls = parameters.get(1).getAsBoolean();
		}

		if(parameters.size() > 2
		&& parameters.get(2).isNumberOrNumberString()) {
			this.precision = parameters.get(2).getAsInteger();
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
				countNulls = parameters.get(1).getAsBoolean();
			}

			if(parameters.size() > 2
			&& parameters.get(2).isNumberOrNumberString()) {
				this.precision = parameters.get(2).getAsInteger();
			}

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculateAverage();

			}else if(param.isJsonObject()) {

				for(const entry of param.getAsJsonObject().entrySet()){
					const value = QueryPartValue.newFromJsonElement(entry.getValue());
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculateAverage();
			}else if(param.isNumberOrNumberString()) {

				this.addValueToAggregation(param, countNulls);
				return this.calculateAverage();
			}


		}

		//return null in all other cases
		return QueryPartValue.newNull();
	}
}
