/**************************************************************************************************************
 * The function records(): creates an array of records. Used for aggregation.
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
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionRecords extends CFWQueryFunction {

	static FUNCTION_NAME = "records";
	static TAGS = ["aggregation"];

	valuesList = new ArrayList();
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionRecords.FUNCTION_NAME+"(condition)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create an array of records.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 `<ul>
		<li><b>condition:&nbsp;</b>(Optional) A boolean or condition to filter records. Records will be added to the aggregation if true.</li>
</ul>
`
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return true;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		//---------------------------
		// Evaluate Condition
		let doAdd = true;

		if(parameters.size() > 0) {
			doAdd = parameters.get(0).getAsBoolean();
		}

		//---------------------------
		// Add Condition
		if(doAdd) {
			this.valuesList.add(QueryPartValue.newFromJsonElement(object.getWrappedObject()));
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-------------------------------
		// Do Not Aggregated
		if(!this.isAggregated) {
			//---------------------------
			// Evaluate Condition
			let doReturn = true;

			if(parameters.size() > 0) {
				doReturn = parameters.get(0).getAsBoolean();
			}

			if(doReturn) {
				return QueryPartValue.newFromJsonElement(object.getWrappedObject().deepCopy());
			}else {
				return QueryPartValue.newNull();
			}
		}


		//-------------------------------
		// Create Array and Return
		const array = new JsonArray();

		for(const value of this.valuesList) {
			array.add(value.getAsJsonElement());
		}

		this.valuesList = new ArrayList(); // reset values
		return QueryPartValue.newFromJsonElement(array);

	}
}
