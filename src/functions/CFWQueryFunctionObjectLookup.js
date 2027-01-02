/**************************************************************************************************************
 * The function objectLookup(): returns the value of an object by its key.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionObjectLookup extends CFWQueryFunction {


	static NAME = "objectLookup";
	static TAGS = ["coding", "objects"];
	static SUMMARY = "Returns the value associated with the key, or null of not found.";
	static SYNTAX = this.NAME+"(object, key)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>object:&nbsp;</b>The object where to look.</li>"
		+"<li><b>key:&nbsp;</b>The key to lookup.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 2) {

			const value = parameters.get(0);
			const key = parameters.get(1).asString();

			if( ! value.isJsonObject()) { return QueryPartValue.newNull(); }

			const paramObject = value.asObject();

			if(paramObject.has(key)) {
				return QueryPartValue.ofJson( paramObject.get(key) );
			}

		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
