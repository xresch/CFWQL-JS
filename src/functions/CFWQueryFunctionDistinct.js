/**************************************************************************************************************
 * The function distinct(): creates an array of values without duplicates. Can be used for aggregation.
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
import { LinkedHashSet, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionDistinct extends CFWQueryFunction {

	static NAME = "distinct";
	static TAGS = ["aggregation"];
	static SUMMARY = "Aggregation function to create an array of distinct values.";
	static SYNTAX = this.NAME+"(valueOrFieldname, includeNulls, doSort)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</li>"
		+"<li><b>includeNulls:&nbsp;</b>(Optional) Specify if null values should be included.(Default: false)</li>"
		+"<li><b>doSort:&nbsp;</b>(Optional) Specify if the resulting array should be sorted.(Default: true)</li>"
		+"</ul>";

	distinctValues = new LinkedHashSet();
	isAggregated = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	canAggregate() {
		return true;
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addValueToAggregation(value, includeNulls) {


		if(!value.isNull() || includeNulls) {
			this.distinctValues.add(value);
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
			includeNulls = parameters.get(1).asBoolean();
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
				includeNulls = parameters.get(1).asBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {
					const current = array.get(i);
					if(!current.isJsonNull() || includeNulls) {
						this.distinctValues.add( QueryPartValue.ofJson(current) );
					}
				}

			}else if(param.isJsonObject()) {
				for(const entry of param.asObject().entrySet()){
					this.distinctValues.add(
						QueryPartValue.ofJson( entry.getValue() )
					);
				}

			}else {
				// just return the value
				return param;
			}

		}

		//-------------------------------
		// Do Sort
		let finalSet = this.distinctValues;
		let doSort = true;
		if(parameters.size() >= 3 ) {
			 doSort = parameters.get(2).asBoolean();
		}

		if(doSort) {
			finalSet = new TreeSet();
			finalSet.addAll(this.distinctValues);
		}

		//-------------------------------
		// Create Array and Return
		const array = new JsonArray();

		for(const value of finalSet) {
			array.add(value.getAsJsonElement());
		}
		this.distinctValues = new LinkedHashSet(); // reset values
		return QueryPartValue.ofJson(array);

	}
}
