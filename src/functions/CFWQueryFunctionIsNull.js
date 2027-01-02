/**************************************************************************************************************
 * The function isnull(): checks if a value is null.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionIsNull extends CFWQueryFunction {


	static NAME = "isnull";
	static TAGS = ["coding"];
	static SUMMARY = "Returns true if the value is null, false otherwise.";
	static SYNTAX = this.NAME+"(valueOrFieldname)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The value or field that should be checked.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 1) {

			const value = parameters.get(0);
			return QueryPartValue.newBoolean( value.isNull() );
		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
