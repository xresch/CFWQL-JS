/**************************************************************************************************************
 * The function countnulls(): counts null values. Can be used for aggregation.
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

export class CFWQueryFunctionCountNulls extends CFWQueryFunction {

	isAggregated = false;

	count = 0;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "countnulls";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_MATH);
		tags.add(_CFWQueryCommon.TAG_AGGREGATION);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "countnulls(valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to create counts.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>(Optional)The value or fieldname used for the count.</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_countnulls.html");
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

		const paramCount = parameters.size();
		if(paramCount === 0) {
			this.count++;
			return;
		}

		const value = parameters.get(0);
		if(value.isNull()) {
			this.count++;
		}

	}

	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		let result = QueryPartValue.newNull();

		if(this.isAggregated) {
			result = QueryPartValue.newNumber(this.count);
		}else if(parameters.size() === 0) {
			result = QueryPartValue.newNull();
		}else{

			const param = parameters.get(0);

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				let nullCount = 0;
				for(let i = 0; i < array.size(); i++) {
					if(array.get(i).isJsonNull()) {
						nullCount++;
					}
				}
				result = QueryPartValue.newNumber(nullCount);

			}else if(param.isJsonObject()) {

				let nullCount = 0;
				for(const entry of param.getAsJsonObject().entrySet()){

					if(entry.getValue().isJsonNull()) {
						nullCount++;
					}
				}
				result = QueryPartValue.newNumber(nullCount);
			}else if(param.isNull()){
				result = QueryPartValue.newNumber(1);
			}else {
				result = QueryPartValue.newNumber(0);
			}
		}

		return result;
	}

}
