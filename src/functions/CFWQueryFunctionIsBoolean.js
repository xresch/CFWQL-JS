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
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIsBoolean extends CFWQueryFunction {


	static NAME = "isboolean";
	static TAGS = ["coding"];
	static SUMMARY = "Returns true if the value is a boolean, false otherwise.";
	static SYNTAX = this.NAME+"(valueOrFieldname, allowStrings)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The value or field that should be checked.</li>"
		+"<li><b>allowStrings:&nbsp;</b>(true) If set to false, if the value is of type string will return false even if the string is a boolean. (Default: true)</li>"
		+"</ul>";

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
				allowStrings = parameters.get(1).asBoolean();
			}

			if(allowStrings) {
				return QueryPartValue.newBoolean( value.isBoolLike() );
			}else {
				return QueryPartValue.newBoolean( value.isBoolean() );
			}
		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
