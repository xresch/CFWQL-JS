/**************************************************************************************************************
 * The function randomFrom(): returns a random value of an array or object.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";

export class CFWQueryFunctionRandomFrom extends CFWQueryFunction {

	static TAGS = ["coding"];
	static SUMMARY = "Returns a random item from an array or object.";
	static SYNTAX = "randomFrom(arrayOrObject, nullPercentage)";
	static SYNTAX_DETAILS =
		 "<ul>"
			+"<li><b>arrayOrObject:&nbsp;</b>An array or object with values to be picked.</li>"
			+"<li><b>nullPercentage:&nbsp;</b>Percentage of null values, define an integer between 0 and 100 (Default: 0).</li>"
		+ "</ul>";


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "randomFrom";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_randomfrom.html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}
		//----------------------------------
		// Initialize
		let nullPercentage = 0;

		//----------------------------------
		// Min Value
		let listValue = null;
		if(parameters.size() >= 1) {

			listValue = parameters.get(0);
			if(!listValue.isJsonArray() && !listValue.isJsonObject()) {
				return listValue;
			}

			//----------------------------------
			// Null Percentage

			if(parameters.size() >= 2) {
				const percentageValue = parameters.get(1);
				if(percentageValue.isNumeric()) {
					nullPercentage = percentageValue.asInteger();
				}
			}
		}


		//----------------------------------
		// Check Return Null
		if(CFW.Random.checkReturnNull(nullPercentage)) { return QueryPartValue.newNull(); };

		//----------------------------------
		// Check Return Null
		if(listValue != null && listValue.isJsonArray()) {
			const array = listValue.asArray();

			const randomIndex = CFW.Random.fromZeroToInteger(array.size()-1);
			return QueryPartValue.ofJson(array.get(randomIndex));

		}else if(listValue.isJsonObject()) {
			const json = listValue.asObject();
			const memberNames = json.keySet().toArray([]);

			const random = CFW.Random.fromArray(memberNames);
			return QueryPartValue.newString(random);

		}

		//Should not be reached
		return QueryPartValue.newNull();


	}
}
