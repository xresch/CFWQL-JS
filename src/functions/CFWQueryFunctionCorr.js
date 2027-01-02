/**************************************************************************************************************
 * The function corr(): calculates the correlation of two values. Used for aggregation.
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
import { JsonElement } from "../runtime/gson/Gson.js";
import { BigDecimal, MathContext } from "../runtime/java/BigDecimal.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryFunctionCorr extends CFWQueryFunction {

	static FUNCTION_NAME = "corr";

	valuesX = new ArrayList();
	valuesY = new ArrayList();

	isAggregated = false;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionCorr.FUNCTION_NAME;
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
		return CFWQueryFunctionCorr.FUNCTION_NAME+"(valueOrFieldname, valueOrFieldname)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to calculate the correlation of two values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			 +"<li><b>valueOrFieldname:&nbsp;</b>The value or fieldname.</li>"
			+"</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionCorr.FUNCTION_NAME+".html");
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
	calculateCorrelation() {

		if(this.valuesX.isEmpty() || this.valuesY.isEmpty()) {
			return QueryPartValue.newNull();
		}

		const size = Math.min(this.valuesX.size(), this.valuesY.size());
		const bigSize = new BigDecimal(size);
        let sumX = BigDecimal.ZERO;
        let sumY = BigDecimal.ZERO;
        let sumXY = BigDecimal.ZERO;
        let sumX2 = BigDecimal.ZERO;
        let sumY2 = BigDecimal.ZERO;

        // Compute sums
        for (let i = 0; i < size; i++) {
            const x = this.valuesX.get(i);
            const y = this.valuesY.get(i);

            sumX = sumX.add(x);
            sumY = sumY.add(y);
            sumXY = sumXY.add(x.multiply(y));
            sumX2 = sumX2.add(x.multiply(x));
            sumY2 = sumY2.add(y.multiply(y));
        }

        // Compute standard deviation components, multiplied by the size.
        // This needs no division and is exact: rounding here gives wrong results for large numbers.
        const numerator = bigSize.multiply(sumXY).subtract( sumX.multiply(sumY) );
        const denominatorX = bigSize.multiply(sumX2).subtract( sumX.multiply(sumX) );
        const denominatorY = bigSize.multiply(sumY2).subtract( sumY.multiply(sumY) );

        // Compute correlation, only the result is rounded
        const denominator = (denominatorX.multiply(denominatorY)).sqrt(MathContext.DECIMAL128);
        if (denominator.compareTo(BigDecimal.ZERO) === 0) {
            return QueryPartValue.newNumber(0); // Avoid division by zero
        }

        return QueryPartValue.newNumber(
        			numerator.divide(denominator, CFW.Math.MATHCONTEXT_HALF_UP)
        		);
	}

	/***********************************************************************************************
	 * Adds a pair of values. The pair is skipped if one of the values is not a number.
	 ***********************************************************************************************/
	addValueToAggregation(valueX, valueY) {

		if(valueX instanceof JsonElement) { valueX = QueryPartValue.newFromJsonElement(valueX); }
		if(valueY instanceof JsonElement) { valueY = QueryPartValue.newFromJsonElement(valueY); }

		if(valueX.isNumberOrNumberString() && valueY.isNumberOrNumberString()) {
			this.valuesX.add(valueX.getAsBigDecimal());
			this.valuesY.add(valueY.getAsBigDecimal());
		}
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		this.isAggregated = true;

		const paramCount = parameters.size();
		if(paramCount < 2) {
			return;
		}

		const valueX = parameters.get(0);
		const valueY = parameters.get(1);

		this.addValueToAggregation(valueX, valueY);

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		//-------------------------------
		// Do Not Aggregated
		if(!this.isAggregated) {

			if(parameters.size() < 2) {
				return QueryPartValue.newNull();
			}

			const valueX = parameters.get(0);
			const valueY = parameters.get(1);

			//---------------------
			// Remove Values of previous Record
			this.valuesX.clear();
			this.valuesY.clear();

			//---------------------
			// ValueX
			if(valueX.isJsonArray() && valueY.isJsonArray() ){
				const arrayX = valueX.getAsJsonArray();
				const arrayY = valueY.getAsJsonArray();
				const size = Math.min(arrayX.size(), arrayY.size());
				for(let i = 0; i < size; i++) {
					this.addValueToAggregation(arrayX.get(i), arrayY.get(i));
				}
			}else {
				this.addValueToAggregation(valueX, valueY);
			}

		}

		//-------------------------------
		// Create Array and Return
		return this.calculateCorrelation();

	}

}
