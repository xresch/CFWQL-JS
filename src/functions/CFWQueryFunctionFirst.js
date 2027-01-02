/**************************************************************************************************************
 * The function first(): returns the first value. Used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";

export class CFWQueryFunctionFirst extends CFWQueryFunction {

	static NAME = "first";
	static TAGS = ["aggregation"];
	static SUMMARY = "Aggregation function to get the first value.";
	static SYNTAX = this.NAME+"(valueOrFieldname, includeNulls)";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</li>"
		+"<li><b>includeNulls:&nbsp;</b>(Optional) Specify if null values should be included.(Default: false)</li>"
		+"</ul>";

	isFirstFound = false;
	firstValue = QueryPartValue.newNull();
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

		if(this.isFirstFound) {
			return;
		}else if(!value.isNull() || includeNulls) {
			this.firstValue = value;
			this.isFirstFound = true;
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
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		// reset
		this.isFirstFound = false;

		if(this.isAggregated) {
			return this.firstValue;
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);
			let includeNulls = false;
			if(parameters.size() > 1) {
				includeNulls = parameters.get(1).asBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.asArray();

				for(let i = 0; i < array.size(); i++) {

					if(!array.get(i).isJsonNull() || includeNulls) {
						return QueryPartValue.ofJson(array.get(i));
					}

				}
				return QueryPartValue.newNull();

			}else if(param.isJsonObject()) {
				for(const entry of param.asObject().entrySet()){
					return QueryPartValue.newString(entry.getKey());
				}

			}else {
				// just return the value
				return param;
			}

		}

		//reset and return null in all other cases
		return QueryPartValue.newNull();
	}
}
