/**************************************************************************************************************
 * The function type(): returns the type of a value as text.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionType extends CFWQueryFunction {

	static TAGS = ["coding"];


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "type";
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "type(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the type of the value as a string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value to get the type for.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const paramCount = parameters.size();
		let type = "null";
		if(paramCount === 0) {
			return QueryPartValue.newString(type);
		}

		const value = parameters.get(0);

		if(value.isString()) {
			type = "string";
		}else if (value.isNumber()) {
			type = "number";
		}else if (value.isBoolean()) {
			type = "boolean";
		}else if (value.isJsonObject()) {
			type = "object";
		}else if (value.isJsonArray()) {
			type = "array";
		}else if (value.isNull()) {
			type = "null";
		}else {
			type = "unknown";
		}

		// return null in other cases
		return QueryPartValue.newString(type);
	}
}
