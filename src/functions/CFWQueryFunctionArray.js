/**************************************************************************************************************
 * The function array(): creates an array of values. Can be used for aggregation.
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
import { ArrayList, Collections } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionArray extends CFWQueryFunction {

	static FUNCTION_NAME = "array";
	static TAGS = ["aggregation"];

	valuesList = new ArrayList();
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionArray.FUNCTION_NAME+"(valueOrFieldname, includeNulls, doSort)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create an array of values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</li>"
			+"<li><b>includeNulls:&nbsp;</b>(Optional) Specify if null values should be included.(Default: false)</li>"
			+"<li><b>doSort:&nbsp;</b>(Optional) Specify if the resulting array should be sorted.(Default: true)</li>"
			+"</ul>"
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
	addValueToAggregation(value, includeNulls) {


		if(!value.isNull() || includeNulls) {
			this.valuesList.add(value);
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		const paramCount = parameters.size();
		if(paramCount === 0) {
			return;
		}

		const value = parameters.get(0);
		let includeNulls = false;
		if(parameters.size() > 1) {
			includeNulls = parameters.get(1).getAsBoolean();
		}


		this.addValueToAggregation(value, includeNulls);


	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-------------------------------
		// Do Not Aggregated
		if(!this.isAggregated) {

			if(parameters.size() === 0) {
				return QueryPartValue.newNull();
			}

			const param = parameters.get(0);
			let includeNulls = false;
			if(parameters.size() > 1) {
				includeNulls = parameters.get(1).getAsBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {
					const current = array.get(i);
					if(!current.isJsonNull() || includeNulls) {
						this.valuesList.add( QueryPartValue.newFromJsonElement(current) );
					}
				}

			}else if(param.isJsonObject()) {
				for(const entry of param.getAsJsonObject().entrySet()){
					this.valuesList.add(
						QueryPartValue.newFromJsonElement( entry.getValue() )
					);
				}

			}else {
				this.valuesList.add(param);
			}

		}

		//-------------------------------
		// Do Sort
		let doSort = true;
		if(parameters.size() >= 3 ) {
			 doSort = parameters.get(2).getAsBoolean();
		}

		if(doSort) {
			Collections.sort(this.valuesList);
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
