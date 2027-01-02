/**************************************************************************************************************
 * The function meta(): gets or sets a value of the metadata, see the command metadata.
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

export class CFWQueryFunctionMeta extends CFWQueryFunction {


	static NAME = "meta";
	static TAGS = ["coding"];
	static SUMMARY = "Sets or gets the value for the metadata property set with the command metadata.";
	static SYNTAX = this.NAME+"(propertyName [, propertyValue])";
	static SYNTAX_DETAILS =
		 "<p><b>propertyName:&nbsp;</b>The name of the property to get or set.</p>"
		+ "<p><b>propertyValue:&nbsp;</b>(Optional)if given, the value will be set.</p>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionMeta.NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return empty string if no params
		if(parameters.size() === 0) { return QueryPartValue.newString(""); }

		//----------------------------------
		// Get / Set Metadata Value
		const propertyName = parameters.get(0).asString();

		if(propertyName != null) {

			//----------------------------------
			// Set Metadata Value
			const metadataObject = this.getContext().getMetadata();

			if(parameters.size() > 1) {
				parameters.get(1).addToJsonObject(propertyName, metadataObject);
			}

			//----------------------------------
			// Get Metadata Value
			return QueryPartValue.ofJson(metadataObject.get(propertyName));
		}

		return QueryPartValue.newString("");


	}
}
