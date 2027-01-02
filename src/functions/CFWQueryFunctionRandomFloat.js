/**************************************************************************************************************
 * The function randomFloat(): returns a random number with decimals.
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

export class CFWQueryFunctionRandomFloat extends CFWQueryFunction {

	static TAGS = ["coding"];
	static SUMMARY = "Returns a random float.";
	static SYNTAX = "randomfloat(min, max, nullPercentage)";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>min:&nbsp;</b>The minimum value(inclusive, default 0).</li>"
			+"<li><b>max:&nbsp;</b>The maximum value(inclusive, default 1).</li>"
			+"<li><b>nullPercentage:&nbsp;</b>Percentage of null values, define an integer between 0 and 100 (Default: 0).</li>"
		+ "</ul>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "randomfloat";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Initialize
		let lowerInclusive = 0;
		let upperInclusive = 1;
		let nullPercentage = 0;

		//----------------------------------
		// Min Value
		if(parameters.size() >= 1) {

			const lowerValue = parameters.get(0);
			if(lowerValue.isNumeric()) {
				lowerInclusive = lowerValue.getAsFloat();
			}

			//----------------------------------
			// Max Value
			if(parameters.size() >= 2) {
				const upperValue = parameters.get(1);
				if(upperValue.isNumeric()) {
					upperInclusive = upperValue.getAsFloat();
				}

				//----------------------------------
				// Null Percentage

				if(parameters.size() >= 3) {
					const percentageValue = parameters.get(2);
					if(percentageValue.isNumeric()) {
						nullPercentage = percentageValue.asInteger();
					}
				}
			}
		}


		//----------------------------------
		// Return Number
		return QueryPartValue.newNumber(
				CFW.Random.floatInRange(lowerInclusive, upperInclusive, nullPercentage)
			);

	}
}
