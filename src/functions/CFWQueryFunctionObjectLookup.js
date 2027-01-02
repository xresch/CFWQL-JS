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


	static FUNCTION_NAME = "objectLookup";
	static TAGS = ["coding", "objects"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionObjectLookup.FUNCTION_NAME+"(object, key)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the value associated with the key, or null of not found.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>object:&nbsp;</b>The object where to look.</li>"
			  +"<li><b>key:&nbsp;</b>The key to lookup.</li>"
			  +"</ul>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//----------------------------------
		// Return same value if not second param
		if(parameters.size() >= 2) {

			const value = parameters.get(0);
			const key = parameters.get(1).getAsString();

			if( ! value.isJsonObject()) { return QueryPartValue.newNull(); }

			const paramObject = value.getAsJsonObject();

			if(paramObject.has(key)) {
				return QueryPartValue.newFromJsonElement( paramObject.get(key) );
			}

		}

		//----------------------------------
		// Return null if not enough params
		return QueryPartValue.newNull();

	}
}
