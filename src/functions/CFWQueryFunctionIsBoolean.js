/**************************************************************************************************************
 * The function isboolean(): checks if a value is a boolean.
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

export class CFWQueryFunctionIsBoolean extends CFWQueryFunction {


	static FUNCTION_NAME = "isboolean";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionIsBoolean.FUNCTION_NAME;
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
		return CFWQueryFunctionIsBoolean.FUNCTION_NAME+"(valueOrFieldname, allowStrings)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns true if the value is a boolean, false otherwise.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>valueOrFieldname:&nbsp;</b>The value or field that should be checked.</li>"
			  +"<li><b>allowStrings:&nbsp;</b>(true) If set to false, if the value is of type string will return false even if the string is a boolean. (Default: true)</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionIsBoolean.FUNCTION_NAME+".html");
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
		//
		if(parameters.size() >= 1) {

			const value = parameters.get(0);

			let allowStrings = true;

			if(parameters.size() >= 2) {
				allowStrings = parameters.get(1).getAsBoolean();
			}

			if(allowStrings) {
				return QueryPartValue.newBoolean( value.isBoolOrBoolString() );
			}else {
				return QueryPartValue.newBoolean( value.isBoolean() );
			}
		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
