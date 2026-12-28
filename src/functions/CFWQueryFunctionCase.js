import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

/************************************************************************************************************
 *
 * @author Reto Scheiwiller, (c) Copyright 2023
 * @license MIT-License
 ************************************************************************************************************/
export class CFWQueryFunctionCase extends CFWQueryFunction {


	static FUNCTION_NAME = "case";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionCase.FUNCTION_NAME;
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
		return CFWQueryFunctionCase.FUNCTION_NAME+"(condition1, value1, condition2, value2, ...)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Evaluates the conditions, returns the value next to the matching condition.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>condition:&nbsp;</b>The condition to evaluate for the case-statement.</li>"
			  +"<li><b>trueValue:&nbsp;</b>The value to return if the condition is true.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionCase.FUNCTION_NAME+".html");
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

			for(let i = 0; i < unevalParams.size(); i++) {

				//----------------------------------
				// Condition

				let condition = unevalParams.get(i);

				if(condition instanceof QueryPartValue) {
					condition = (condition).convertFieldnameToFieldvalue(object);
				}

				if(condition.determineValue(object).getAsBoolean()) {

					if(i++ < unevalParams.size()) {
						//---------------------
						// Return True Value
						let trueValue = unevalParams.get(i);
						if(trueValue instanceof QueryPartValue) {
							trueValue = trueValue.convertFieldnameToFieldvalue(object);
						}
						return trueValue.determineValue(object);

					}else {
						break; //not enough parameters
					}
				}else {
					i++;
				}
			}
		}

		//----------------------------------
		// Return empty string if not enough params
		// or nothing matched
		return QueryPartValue.newNull();

	}

}
