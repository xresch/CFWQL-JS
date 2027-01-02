/**************************************************************************************************************
 * The function fields(): returns the names of the fields that are currently known.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { JsonArray } from "../runtime/gson/Gson.js";

export class CFWQueryFunctionFields extends CFWQueryFunction {


	static NAME = "fields";
	static TAGS = ["general"];
	static SUMMARY = "Returns the current list of detected fields.";
	static SYNTAX = this.NAME+"(excludeFieldsArray)";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>excludeFieldsArray:&nbsp;</b>(Optional) Array of fieldnames to exclude.</li>"
		+"</ul>";

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	receiveStringParamsLiteral() {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		const detectedFieldnames = this.context.getFinalFieldnames();
		for(const withoutFields of parameters) {

			for(const fieldname of withoutFields.getAsStringArray()){
				detectedFieldnames.remove(fieldname);
			}
		}

		const array = new JsonArray();
		for(const fieldname of detectedFieldnames) {
			array.add(fieldname);
		}

		return QueryPartValue.newJson(array);
	}
}
