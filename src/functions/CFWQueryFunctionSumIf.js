/**************************************************************************************************************
 * The function sumif(): calculates the sum of the values that fulfill a condition. Can be used for aggregation.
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
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionSumIf extends CFWQueryFunction {

	static FUNCTION_NAME = "sumif";

	sum = new BigDecimal(0);

	isAggregated = false;


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionSumIf.FUNCTION_NAME;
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
		return CFWQueryFunctionSumIf.FUNCTION_NAME+"(valueOrFieldname, condition)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create sum based on conditions.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
				+"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname used to add to the sum.</li>"
				+"<li><b>condition:&nbsp;</b>(Optional)An expression, if evaluates to true, add the value to the sum. (default: true)</li>"
				+"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionSumIf.FUNCTION_NAME+".html");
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
			this.sum = this.sum.add(value.getAsBigDecimal());
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getSum() {

		const result = QueryPartValue.newNumber(this.sum);

		//reset aggregation
		this.sum = new BigDecimal(0);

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
		if(paramCount === 1) {
			this.addValueToAggregation(value);
			return;
		}

		const doAddToSum = parameters.get(1).getAsBoolean();
		if(doAddToSum) {
			this.addValueToAggregation(value);
		}
	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.isAggregated) {
			return this.getSum();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}

		//reset and return null in all other cases
		this.sum = new BigDecimal(0);
		return QueryPartValue.newNull();
	}

}
