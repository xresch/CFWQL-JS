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


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "randomfloat";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "randomfloat(min, max, nullPercentage)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a random float.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>min:&nbsp;</b>The minimum value(inclusive, default 0).</li>"
					+"<li><b>max:&nbsp;</b>The maximum value(inclusive, default 1).</li>"
					+"<li><b>nullPercentage:&nbsp;</b>Percentage of null values, define an integer between 0 and 100 (Default: 0).</li>"
				+ "</ul>"
		);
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
			if(lowerValue.isNumberOrNumberString()) {
				lowerInclusive = lowerValue.getAsFloat();
			}

			//----------------------------------
			// Max Value
			if(parameters.size() >= 2) {
				const upperValue = parameters.get(1);
				if(upperValue.isNumberOrNumberString()) {
					upperInclusive = upperValue.getAsFloat();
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
				CFW.Random.floatInRange(lowerInclusive, upperInclusive, nullPercentage)
			);

	}
}
