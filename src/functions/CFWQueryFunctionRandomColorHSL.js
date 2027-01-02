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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionRandomColorHSL extends CFWQueryFunction {


	static FUNCTION_NAME = "randomColorHSL";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionRandomColorHSL.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionRandomColorHSL.FUNCTION_NAME+"(minS, maxS, minL, maxL)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a HSL CSS color string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>minS:&nbsp;</b>(Optional)The minimum saturation in percent 0-100.</li>"
					+"<li><b>maxS:&nbsp;</b>(Optional)The maximum saturation in percent 0-100.</li>"
					+"<li><b>minL:&nbsp;</b>(Optional)The minimum lightness in percent 0-100.</li>"
					+"<li><b>maxL:&nbsp;</b>(Optional)The maximum lightness in percent 0-100.</li>"
				+ "</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionRandomColorHSL.FUNCTION_NAME+".html");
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
		let minS = 50;
		let maxS = 70;
		let minL = 20;
		let maxL = 50;

		//----------------------------------
		// MinS Value
		if(parameters.size() > 0) {

			const minSValue = parameters.get(0);
			if(minSValue.isNumberOrNumberString()) {
				minS = minSValue.getAsInteger();
			}

			//----------------------------------
			// MaxS Value
			if(parameters.size() > 1) {
				const maxSValue = parameters.get(1);
				if(maxSValue.isNumberOrNumberString()) {
					maxS = maxSValue.getAsInteger();
				}

				//----------------------------------
				// MinL Value
				if(parameters.size() > 2) {
					const minLValue = parameters.get(2);
					if(minLValue.isNumberOrNumberString()) {
						minL = minLValue.getAsInteger();
					}

					//----------------------------------
					// MaxL Value
					if(parameters.size() > 3) {
						const maxLValue = parameters.get(3);
						if(maxLValue.isNumberOrNumberString()) {
							maxL = maxLValue.getAsInteger();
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
