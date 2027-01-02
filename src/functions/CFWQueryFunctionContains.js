/**************************************************************************************************************
 * The function contains(): checks if a text, array or object contains a value.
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
import { QueryPartValue, QueryPartValueType } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonNull, JsonPrimitive } from "../runtime/gson/Gson.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionContains extends CFWQueryFunction {

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "contains";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "contains(valueOrFieldname, itemToFind)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Checks whether a item is present in a value or not.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>(Optional)The value or fieldname to bechecked by the contains operation.</p>"
			 + "<p><b>itemToFind:&nbsp;</b>The item that should be searched in the value.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_contains.html");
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
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		let result = false;

		if(parameters.size() <= 1) {
			return QueryPartValue.newNull();
		}else {

			const valueToCheck = parameters.get(0);
			const itemToFind = parameters.get(1);

			if(itemToFind.isJson()) {
				this.context.addMessageError("contains(): Error - Second parameter cannot be an Object or Array.");
				return QueryPartValue.newBoolean(false);
			}

			switch(valueToCheck.type()) {

				//--------------------------------------
				// Check String
				case QueryPartValueType.STRING:
				case QueryPartValueType.NUMBER:
					result = itemToFind.containedInElement(new JsonPrimitive(valueToCheck.getAsString()));
					return QueryPartValue.newBoolean(result);

				case QueryPartValueType.BOOLEAN:
					result = itemToFind.containedInElement(new JsonPrimitive(valueToCheck.getAsBoolean()));
					return QueryPartValue.newBoolean(result);

				case QueryPartValueType.NULL:
					result = itemToFind.containedInElement(JsonNull.INSTANCE);
					return QueryPartValue.newBoolean(result);

				//--------------------------------------
				// Check JSON
				case QueryPartValueType.JSON:

					if(valueToCheck.isJsonArray()) {

						//------------------------------
						// Check Array
						const array = valueToCheck.getAsJsonArray();

						for(const current of array) {
							result = itemToFind.equalsElement(current);
							if(result === true) {
								return QueryPartValue.newBoolean(true);
							}
						}

					}else if(valueToCheck.isJsonObject()) {
						//-----------------------------
						// Check Object
						const objectToCheck = valueToCheck.getAsJsonObject();
						for(const current of objectToCheck.keySet()) {
							result = itemToFind.equalsElement(new JsonPrimitive(current));
							if(result === true) {
								return QueryPartValue.newBoolean(true);
							}
						}

					}
					break;

				default:
					this.context.addMessageError("contains(): Error - theoretically unreachable case reached.");
					break;

			}

		}

		return QueryPartValue.newBoolean(result);
	}


}
