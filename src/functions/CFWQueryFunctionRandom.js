/**************************************************************************************************************
 * The function random(): returns a random integer.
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

export class CFWQueryFunctionRandom extends CFWQueryFunction {


	static FUNCTION_NAME = "random";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionRandom.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionRandom.FUNCTION_NAME+"(min, max, nullPercentage)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a random integer.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>min:&nbsp;</b>The minimum value(inclusive, default 0).</li>"
					+"<li><b>max:&nbsp;</b>The maximum value(inclusive, default 100).</li>"
					+"<li><b>nullPercentage:&nbsp;</b>Percentage of null values, define an integer between 0 and 100 (Default: 0).</li>"
				+ "</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionRandom.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {
		// not supported
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Initialize
		let lowerInclusive = 0;
		let upperInclusive = 100;
		let nullPercentage = 0;

		//----------------------------------
		// Min Value
		if(parameters.size() >= 1) {

			const lowerValue = parameters.get(0);
			if(lowerValue.isNumberOrNumberString()) {
				lowerInclusive = lowerValue.getAsInteger();
			}

			//----------------------------------
			// Max Value
			if(parameters.size() >= 2) {
				const upperValue = parameters.get(1);
				if(upperValue.isNumberOrNumberString()) {
					upperInclusive = upperValue.getAsInteger();
				}

				//----------------------------------
				// Null Percentage

				if(parameters.size() >= 3) {
					const percentageValue = parameters.get(2);
					if(percentageValue.isNumberOrNumberString()) {
						nullPercentage = percentageValue.getAsInteger();
					}
				}
			}
		}


		//----------------------------------
		// Return Number
		return QueryPartValue.newNumber(
				CFW.Random.integer(lowerInclusive, upperInclusive, nullPercentage)
			);

	}

}
