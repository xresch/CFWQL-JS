/**************************************************************************************************************
 * The function tojson(): converts a text into an object or array.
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
import { JsonObject } from "../runtime/gson/Gson.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionToJSON extends CFWQueryFunction {


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "tojson";
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		tags.add(_CFWQueryCommon.TAG_STRINGS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		return tags;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "tojson(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns a value as a json object or array.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value to convert to a JSON value.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_tojson.html");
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

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return QueryPartValue.newNull();
		}

		const valueToConvert = parameters.get(0);

		if(valueToConvert.isNullOrEmptyString()) {
			return QueryPartValue.newFromJsonElement(new JsonObject());
		}

		if(valueToConvert.isString()) {
			const stringValue = valueToConvert.getAsString();
			if(stringValue.startsWith("{") || stringValue.startsWith("[") ) {
				return QueryPartValue.newFromJsonElement(
						CFW.JSON.stringToJsonElement(stringValue)
					);
			}else {
				return QueryPartValue.newJson(valueToConvert.getAsJsonElement());
			}
		}


		// return null in other cases
		return QueryPartValue.newJson(valueToConvert.getAsJsonElement());
	}

}
