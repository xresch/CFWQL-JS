/**************************************************************************************************************
 * The function count(): counts values. Can be used for aggregation.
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
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionCount extends CFWQueryFunction {

	static FUNCTION_NAME = "count";

	count = 0;
	isAggregated = false;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionCount.FUNCTION_NAME;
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
		return CFWQueryFunctionCount.FUNCTION_NAME+"(valueOrFieldname, countNulls)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create counts.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>(Optional)The value or fieldname used for the count.</p>"
			 + "<p><b>countNulls:&nbsp;</b>(Optional)Toggle if null values and empty strings should be counted or not(Default:false).</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionCount.FUNCTION_NAME+".html");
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

		const value = parameters.get(0);
		let countNulls = false;
		if(paramCount > 1) {
			countNulls = parameters.get(1).getAsBoolean();
		}

		if(!value.isNullOrEmptyString()) {
			this.count++;
		}else if(countNulls) {
			this.count++;
		}

	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		let result = QueryPartValue.newNull();
		if(this.isAggregated || parameters.size() === 0) {
			result = QueryPartValue.newNumber(this.count);
		}else if(parameters.size() > 0) {

			const param = parameters.get(0);

			if(param.isJsonArray()) {
				result = QueryPartValue.newNumber(param.getAsJsonArray().size());
			}else if(param.isJsonObject()) {
				result = QueryPartValue.newNumber(param.getAsJsonObject().entrySet().size());
			}else if(param.isNull()) {
				result = QueryPartValue.newNull();
			}else {
				result = QueryPartValue.newNumber(1);
			}
		}

		this.count++;

		return result;
	}

}
