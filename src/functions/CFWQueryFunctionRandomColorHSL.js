/**************************************************************************************************************
 * The function randomColorHSL(): returns a random color.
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

export class CFWQueryFunctionRandomColorHSL extends CFWQueryFunction {


	static NAME = "randomColorHSL";
	static TAGS = ["format"];
	static SUMMARY = "Returns a HSL CSS color string.";
	static SYNTAX = this.NAME+"(minS, maxS, minL, maxL)";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>minS:&nbsp;</b>(Optional)The minimum saturation in percent 0-100.</li>"
			+"<li><b>maxS:&nbsp;</b>(Optional)The maximum saturation in percent 0-100.</li>"
			+"<li><b>minL:&nbsp;</b>(Optional)The minimum lightness in percent 0-100.</li>"
			+"<li><b>maxL:&nbsp;</b>(Optional)The maximum lightness in percent 0-100.</li>"
		+ "</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Initialize
		let minS = 50;
		let maxS = 70;
		let minL = 20;
		let maxL = 50;

		//----------------------------------
		// MinS Value
		if(parameters.size() > 0) {

			const minSValue = parameters.get(0);
			if(minSValue.isNumeric()) {
				minS = minSValue.asInteger();
			}

			//----------------------------------
			// MaxS Value
			if(parameters.size() > 1) {
				const maxSValue = parameters.get(1);
				if(maxSValue.isNumeric()) {
					maxS = maxSValue.asInteger();
				}

				//----------------------------------
				// MinL Value
				if(parameters.size() > 2) {
					const minLValue = parameters.get(2);
					if(minLValue.isNumeric()) {
						minL = minLValue.asInteger();
					}

					//----------------------------------
					// MaxL Value
					if(parameters.size() > 3) {
						const maxLValue = parameters.get(3);
						if(maxLValue.isNumeric()) {
							maxL = maxLValue.asInteger();
						}


					}
				}
			}
		}


		//----------------------------------
		// Return Number
		return QueryPartValue.newString(
				CFW.Random.colorHSL(minS, maxS, minL, maxL)
			);

	}
}
