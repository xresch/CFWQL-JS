/**************************************************************************************************************
 * The function if(): returns one of two values, depending on a condition.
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

export class CFWQueryFunctionIf extends CFWQueryFunction {


	static FUNCTION_NAME = "if";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionIf.FUNCTION_NAME;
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
		return CFWQueryFunctionIf.FUNCTION_NAME+"(condition, trueValue, falseValue)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Evaluates the condition, returns the respective value for true or false.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>condition:&nbsp;</b>The condition to evaluate for the if-statement.</li>"
			  +"<li><b>trueValue:&nbsp;</b>The value to return if the condition is true.</li>"
			  +"<li><b>falseValue:&nbsp;</b>The value to return if the condition is false.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionIf.FUNCTION_NAME+".html");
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
	doPreEvaluate() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(unevalParams.size() >= 2) {

			//----------------------------
			// Condition
			let condition = unevalParams.get(0);

			if(condition instanceof QueryPartValue) {
				condition = (condition).convertFieldnameToFieldvalue(object);
			}

			//----------------------------
			// True False Parts
			let trueValue = unevalParams.get(1);
			let falseValue = (unevalParams.size() >= 3) ? unevalParams.get(2) : QueryPartValue.newString("");

			if(condition.determineValue(object).getAsBoolean()) {

				//---------------------
				// Return True Value
				if(trueValue instanceof QueryPartValue) {
					trueValue = trueValue.convertFieldnameToFieldvalue(object);
				}
				return trueValue.determineValue(object);
			}else {
				//---------------------
				// Return False Value
				if(falseValue instanceof QueryPartValue) {
					falseValue = falseValue.convertFieldnameToFieldvalue(object);
				}
				return falseValue.determineValue(object);
			}
		}

		//----------------------------------
		// Return empty string if not enough params
		return QueryPartValue.newNull();

	}

}
