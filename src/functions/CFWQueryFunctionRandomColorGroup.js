/**************************************************************************************************************
 * The function randomColorGroup(): returns a color for a group, the same group always gets the same color.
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
import { HashMap, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionRandomColorGroup extends CFWQueryFunction {


	static FUNCTION_NAME = "randomColorGroup";

	// contains group and color
	groupColorsCache = new HashMap();

	constructor(context) {
		super(context);
	}

	lastHueValue = 0;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionRandomColorGroup.FUNCTION_NAME;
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
		return CFWQueryFunctionRandomColorGroup.FUNCTION_NAME+"(group, minS, maxS, minL, maxL)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a HSL CSS color string for a group.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
					+"<li><b>group:&nbsp;</b>(Optional)The name of the group.</li>"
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
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionRandomColorGroup.FUNCTION_NAME+".html");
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
		let group = null;
		let minS = 50;
		let maxS = 70;
		let minL = 30;
		let maxL = 50;

		//----------------------------------
		// Group Value
		if(parameters.size() > 0) {

			const groupValue = parameters.get(0);
			group = groupValue.getAsString();

			if(this.groupColorsCache.containsKey(group)) {
				return this.groupColorsCache.get(group);
			}

			//----------------------------------
			// MinS Value
			if(parameters.size() > 1) {

				const minSValue = parameters.get(1);
				if(minSValue.isNumberOrNumberString()) {
					minS = minSValue.getAsInteger();
				}

				//----------------------------------
				// MaxS Value
				if(parameters.size() > 2) {
					const maxSValue = parameters.get(2);
					if(maxSValue.isNumberOrNumberString()) {
						maxS = maxSValue.getAsInteger();
					}

					//----------------------------------
					// MinL Value
					if(parameters.size() > 3) {
						const minLValue = parameters.get(3);
						if(minLValue.isNumberOrNumberString()) {
							minL = minLValue.getAsInteger();
						}

						//----------------------------------
						// MaxL Value
						if(parameters.size() > 4) {
							const maxLValue = parameters.get(4);
							if(maxLValue.isNumberOrNumberString()) {
								maxL = maxLValue.getAsInteger();
							}


						}
					}
				}
			}
		}

		//----------------------------------
		// Return Number
		if(group == null) {
			 return QueryPartValue.newString(
					CFW.Random.colorHSL(minS, maxS, minL, maxL)
				);
		}

		//----------------------------------
		// Create Hue

		let hueValue = JavaUtils.hashCode(group) % 360;

		// make sure there is enough difference
		if( Math.abs(this.lastHueValue - hueValue) < 50) {
			if(this.lastHueValue < hueValue) {
				hueValue += 50 - Math.abs(this.lastHueValue - hueValue) + CFW.Random.integer(-10, +10);
			}else {
				hueValue -= 50 - Math.abs(this.lastHueValue - hueValue) + CFW.Random.integer(-10, +10);;
			}
		}

		this.lastHueValue = hueValue;

		//----------------------------------
		// Create Color
		const color =  QueryPartValue.newString(
				CFW.Random.colorSL(hueValue, minS, maxS, minL, maxL)
			);

		this.groupColorsCache.put(group, color);

		return color;

	}

}
