/**************************************************************************************************************
 * The function min(): finds the lowest value. Can be used for aggregation.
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
import { TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionMin extends CFWQueryFunction {

	min = null;
	isAggregated = false;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "min";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_AGGREGATION);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "min(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to find the minimum value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_min.html");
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
	addValueToAggregation(value) {

		if(value.isNumberOrNumberString()) {

			const decimal = value.getAsBigDecimal();

			if(this.min == null ) {
				this.min = decimal;
			}else if(decimal != null) {
				this.min = this.min.min(decimal);
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getMinimum() {

		const result = QueryPartValue.newNumber(this.min);

		//reset aggregation
		this.min = null;

		return result;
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

		this.addValueToAggregation(value);

	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if(this.isAggregated) {
			return this.getMinimum();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					this.addValueToAggregation(value);
				}
				return this.getMinimum();

			}else if(param.isJsonObject()) {

				for(const entry of param.getAsJsonObject().entrySet()){
					const value = QueryPartValue.newFromJsonElement(entry.getValue());
					this.addValueToAggregation(value);
				}
				return this.getMinimum();
			}else if(param.isNumberOrNumberString()) {

				this.addValueToAggregation(param);
				return this.getMinimum();
			}


		}

		//reset and return null in all other cases
		this.min = null;
		return QueryPartValue.newNull();

	}

}
