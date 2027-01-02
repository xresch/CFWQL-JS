/**************************************************************************************************************
 * The function length(): returns the length of an array, object or text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionLength extends CFWQueryFunction {


	static FUNCTION_NAME = "length";
	static TAGS = ["strings", "arrays", "objects"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionLength.FUNCTION_NAME+"(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the length of an array, object or string representation of a value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value to get the length for.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-----------------------------
		// Handle no Param
		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNumber(0);
		}

		//-----------------------------
		// Handle value is null
		const initialValue = parameters.get(0);
		if(initialValue.isNull()) {
			return QueryPartValue.newNull();
		}

		//-----------------------------
		// Handle Array and Object
		if(initialValue.isJson()) {
			if(initialValue.isJsonArray()) {
				return QueryPartValue.newNumber(initialValue.getAsJsonArray().size());
			}else {
				return QueryPartValue.newNumber(initialValue.getAsJsonObject().size());
			}
		}

		//-----------------------------
		// Handle others
		return QueryPartValue.newNumber(initialValue.getAsString().length);


	}
}
