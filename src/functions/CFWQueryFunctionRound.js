/**************************************************************************************************************
 * The function round(): rounds a number.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { JavaUtils } from "../runtime/java/JavaUtils.js";
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { RoundingMode } from "../runtime/java/BigDecimal.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionRound extends CFWQueryFunction {


	static FUNCTION_NAME = "round";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionRound.FUNCTION_NAME;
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
		return CFWQueryFunctionRound.FUNCTION_NAME+"(number, precision)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the rounded representation for a number.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>number:&nbsp;</b>The value that should be rounded.</p>"
			 + "<p><b>precision:&nbsp;</b>Number of decimal places.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionRound.FUNCTION_NAME+".html");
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

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNumber(0);
		}

		const initialValue = parameters.get(0);


		if(initialValue.isNumberOrNumberString()) {
			let precision = 0;
			if(paramCount > 1 && parameters.get(0).isNumberOrNumberString()) {
				precision = JavaUtils.unbox(parameters.get(1).getAsInteger());
			}

			return QueryPartValue.newNumber(
					initialValue.getAsBigDecimal().setScale(precision, RoundingMode.HALF_UP)
				);
		}

		// return empty in other cases
		return QueryPartValue.newNumber(0);
	}

}
