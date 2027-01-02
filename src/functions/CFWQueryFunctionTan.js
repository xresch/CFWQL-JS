/**************************************************************************************************************
 * The function tan(): returns the tangent of an angle, in radians or degrees.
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
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionTan extends CFWQueryFunction {

	static FUNCTION_NAME = "tan";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTan.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_MATH);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionTan.FUNCTION_NAME+"(number, useDegrees)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the tangent value of a radians or degree value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>number:&nbsp;</b>The value you want the tangent value for.</li>"
			+"<li><b>useDegrees:&nbsp;</b>(Optional)Set to true to use degrees instead of radians for first parameter.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTan.FUNCTION_NAME+".html");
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

		//-----------------------------
		// Handle empty params
		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNumber(0);
		}

		//-----------------------------
		// Get Value to Calculate
		const initialValue = parameters.get(0);


		//-----------------------------
		// Calculate
		if(initialValue.isNumberOrNumberString()) {

			//-----------------------------
			// Get useDegrees
			let useDegrees = false;
			if(paramCount >= 2) {
				const booleanValue = parameters.get(1);
				if(booleanValue.isBoolOrBoolString()) {
					useDegrees = booleanValue.getAsBoolean();
				}
			}

			//-----------------------------
			// Calculate Value
			let doubleValue = initialValue.getAsDouble();

			if(useDegrees) {
				doubleValue = JavaUtils.toRadians(doubleValue);
			}

			return QueryPartValue.newNumber(
					Math.tan( doubleValue )
				);


		}

		// return empty in other cases
		return QueryPartValue.newNumber(0);
	}

}
