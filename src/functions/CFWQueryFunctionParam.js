/**************************************************************************************************************
 * The function param(): returns the value of a parameter, or a fallback value.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";

export class CFWQueryFunctionParam extends CFWQueryFunction {


	static NAME = "param";
	static TAGS = ["coding"];
	static SUMMARY = "Gets the value for the parameter..";
	static SYNTAX = this.NAME+"(propertyName [, fallbackForNullOrEmpty])";
	static SYNTAX_DETAILS =
		 "<p><b>propertyName:&nbsp;</b>The name of the property to get or set.</p>"
		+ "<p><b>fallbackForNullOrEmpty:&nbsp;</b>(Optional)if given, this value will be used if the parameter value is null or empty string.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionParam.NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// Get / Set Global Value
		const propertyName = parameters.get(0).asString();

		if(propertyName != null) {

			//----------------------------------
			// Se Global Value

			const paramsObject = this.getContext().getParameters();
			const param = paramsObject.get(propertyName);

			if(parameters.size() > 1) {
				if(param == null
				|| param.isJsonNull()
				|| (param.isJsonPrimitive() && param.asString().trim().length === 0)
				) {
					return parameters.get(1);
				}
			}

			//----------------------------------
			// Get Param Value
			return QueryPartValue.ofJson(param);
		}

		return QueryPartValue.newString("");


	}
}
