/**************************************************************************************************************
 * The function distinctStream(): creates an array of values, equal values that follow each other are only added once.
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
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class CFWQueryFunctionDistinctStream extends CFWQueryFunction {

	static NAME = "distinctStream";
	static TAGS = ["aggregation"];
	static SUMMARY = "Aggregation function to create an array of values, where successively equal values are reduced to a single entry.";
	static SYNTAX = this.NAME+"(valueOrFieldname, includeNulls, doSort)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</li>"
		+"<li><b>includeNulls:&nbsp;</b>(Optional) Specify if null values should be included.(Default: true)</li>"
		+"<li><b>doSort:&nbsp;</b>(Optional) Specify if the resulting array should be sorted.(Default: false)</li>"
		+"</ul>";

	distinctValues = new ArrayList();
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

			if(!this.distinctValues.isEmpty()) {

				const lastValue = this.distinctValues.get(this.distinctValues.size()-1);
				if( ! JavaUtils.equals(lastValue, value) ) {
					this.distinctValues.add(value);
				}

			}else {
				this.distinctValues.add(value);
			}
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
		let includeNulls = true;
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
			let includeNulls = true;
			if(parameters.size() > 1) {
				includeNulls = parameters.get(1).asBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {
					const current = array.get(i);
					this.addValueToAggregation(QueryPartValue.ofJson(current), includeNulls);
				}

			}else if(param.isJsonObject()) {
				for(const entry of param.asObject().entrySet()){
					const current = entry.getValue();
					this.addValueToAggregation(QueryPartValue.ofJson(current), includeNulls);
				}

			}else {
				// just return the value
				return param;
			}

		}

		//-------------------------------
		// Do Sort
		const finalSet = this.distinctValues;
		let doSort = false;
		if(parameters.size() >= 3 ) {
			 doSort = parameters.get(2).asBoolean();
		}

		if(doSort) {
			this.distinctValues.sort(null);
		}

		//-------------------------------
		// Create Array and Return
		const array = new JsonArray();

		for(const value of finalSet) {
			array.add(value.getAsJsonElement());
		}
		this.distinctValues = new ArrayList(); // reset values
		return QueryPartValue.ofJson(array);

	}
}
