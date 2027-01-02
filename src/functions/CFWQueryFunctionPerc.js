/**************************************************************************************************************
 * The function perc(): calculates a percentile. Can be used for aggregation.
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
import { BigDecimal } from "../runtime/java/BigDecimal.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionPerc extends CFWQueryFunction {

	values = new ArrayList();

	percentile = null;
	isAggregated = false;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "perc";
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
		return "perc(valueOrFieldname, percentile, includeNulls)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to calculate percentile values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the count.</p>"
			 + "<p><b>percentile:&nbsp;</b>(Optional)Value from 0 to 100 to define which percentile to calculate(Default:50).</p>"
			 + "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included in the percentile calculation(Default:false).</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_perc.html");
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
	addValueToAggregation(value, countNulls) {

		//---------------------------------
		// Store values
		if(value.isNumberOrNumberString()) {
			this.values.add(value.getAsBigDecimal());
		}else if(countNulls && value.isNull()) {
			this.values.add(new BigDecimal(0));
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	calculatePercentile() {

		if(this.percentile == null) {
			this.percentile = 50;
		}

		const percentileValue = CFW.Math.bigPercentile(this.percentile, this.values);

		//reset values
		this.values = new ArrayList();
		this.percentile = null;

		return QueryPartValue.newNumber(percentileValue);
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

		//---------------------------------
		// Resolve Percentile
		this.resolvePercentile(parameters);

		//---------------------------------
		// Resolve countNulls
		let countNulls = false;
		if(paramCount > 2) {
			countNulls = parameters.get(2).getAsBoolean();
		}

		this.addValueToAggregation(value, countNulls);

	}

	/***********************************************************************************************
	 * If percentile was not yet resolved, get it from parameters.
	 ***********************************************************************************************/
	resolvePercentile(parameters) {
		//---------------------------------
		// Resolve Percentile
		if(this.percentile == null && parameters.size() > 1) {
			if(parameters.get(1).isNumberOrNumberString()) {
				// can have decimals, like 99.9
				this.percentile = parameters.get(1).getAsBigDecimal()
										.max(CFW.Math.ZERO)
										.min(CFW.Math.BIG_100);
			}
		}
	}


	/***********************************************************************************************
	 * Returns the current count and increases it by 1;
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {


		if(this.isAggregated) {
			return this.calculatePercentile();
		}else if(parameters.size() === 0) {
			return QueryPartValue.newNull();
		}else {

			const param = parameters.get(0);
			this.resolvePercentile(parameters);

			let countNulls = false;
			if(parameters.size() > 2) {
				countNulls = parameters.get(2).getAsBoolean();
			}

			if(param.isJsonArray()) {

				const array = param.getAsJsonArray();

				for(let i = 0; i < array.size(); i++) {

					//Be lazy, use QueryPart for conversion
					const value = QueryPartValue.newFromJsonElement(array.get(i));
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculatePercentile();

			}else if(param.isJsonObject()) {

				for(const entry of param.getAsJsonObject().entrySet()){
					const value = QueryPartValue.newFromJsonElement(entry.getValue());
					this.addValueToAggregation(value, countNulls);
				}
				return this.calculatePercentile();
			}else if(param.isNumberOrNumberString()) {

				this.addValueToAggregation(param, countNulls);
				return this.calculatePercentile();
			}

		}

		//return null in all other cases
		return QueryPartValue.newNull();
	}

}
