/**************************************************************************************************************
 * The function object(): creates an object out of names and values.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonNull, JsonObject } from "../runtime/gson/Gson.js";

export class CFWQueryFunctionObject extends CFWQueryFunction {


	static FUNCTION_NAME = "object";
	static TAGS = ["objects"];

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionObject.FUNCTION_NAME+"(fieldnameA, valueA, fieldnameB, valueB, ...)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates a new object assigning the values to the specified fieldnames.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
			  +"<li><b>fieldname:&nbsp;</b>The name of the new field in the object.</li>"
			  +"<li><b>value:&nbsp;</b>The value that should be assigned to the field.</li>"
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

			const newObject = new JsonObject();

			for(let i = 0; i < parameters.size(); i++) {

				const fieldnameValue = parameters.get(i);
				const fieldname = fieldnameValue.getAsString();

				if(i++ < parameters.size()) {
					const value = parameters.get(i);
					newObject.add(fieldname, value.getAsJsonElement());
				}else {
					newObject.add(fieldname, JsonNull.INSTANCE);
				}

			}

			return QueryPartValue.newJson(newObject);
		}

		//----------------------------------
		// Return empty string if not enough params
		// or nothing matched
		return QueryPartValue.newJson(new JsonObject());

	}
}
