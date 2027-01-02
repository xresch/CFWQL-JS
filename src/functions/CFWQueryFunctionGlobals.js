/**************************************************************************************************************
 * The function globals(): gets or sets a global value, see the command globals.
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

export class CFWQueryFunctionGlobals extends CFWQueryFunction {


	static NAME = "globals";
	static TAGS = ["coding"];
	static SUMMARY = "Sets or gets the value for the global property set with the command globals.";
	static SYNTAX = this.NAME+"(propertyName [, propertyValue])";
	static SYNTAX_DETAILS =
		 "<p><b>propertyName:&nbsp;</b>The name of the property to get or set.</p>"
		+ "<p><b>propertyValue:&nbsp;</b>(Optional)if given, the value will be set.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionGlobals.NAME+".html");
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
			// Set Global Value
			const globalsObject = this.getContext().getGlobals();

			if(parameters.size() > 1) {
				parameters.get(1).addToJsonObject(propertyName, globalsObject);
			}

			//----------------------------------
			// Get Global Value
			return QueryPartValue.ofJson(globalsObject.get(propertyName));
		}

		return QueryPartValue.newString("");


	}
}
