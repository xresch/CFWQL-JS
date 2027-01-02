/**************************************************************************************************************
 * The function median(): calculates the median. Can be used for aggregation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { FeatureQuery } from "../core/FeatureQuery.js";
import { CFWQueryFunctionPerc } from "./CFWQueryFunctionPerc.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

											//!!!!!!!!!!!!!!!!!!!!!!!
											//!!!!!!!!!!!!!!!!!!!!!!!
											// Beware of the mighty
											// extension!
											// vvvvvvvvvvvvvvvvvvvvvv
export class CFWQueryFunctionMedian extends CFWQueryFunctionPerc {

	constructor(context) {
		super(context);

		this.percentile = 50;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "median";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return "median(valueOrFieldname, includeNulls)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Aggregation function to calculate median values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>valueOrFieldname:&nbsp;</b>The value or fieldname used for the count.</p>"
			 + "<p><b>includeNulls:&nbsp;</b>(Optional)Toggle if null values should be included in the median(Default:false).</p>"
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_median.html");
	}


	/***********************************************************************************************
	 * Creates parameters for perc-Function by mapping of median function parameters and adding
	 ***********************************************************************************************/
	createPercParams(parameters) {
		const percParams = new ArrayList();

		//-----------------------------------
		//handle value param
		if(parameters.size() > 0) {
			percParams.add(parameters.get(0));
			percParams.add(QueryPartValue.newNumber(50));
		}

		//-----------------------------------
		//handle value param
		if(parameters.size() > 1) {
			percParams.add(parameters.get(1));
		}
		return percParams;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {

		super.aggregate(object, this.createPercParams(parameters));

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	calculatePercentile() {

		const medianValue = CFW.Math.bigMedian(this.values);

		//reset values
		this.values = new ArrayList();
		this.percentile = null;

		return QueryPartValue.newNumber(medianValue);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		return super.execute(object, this.createPercParams(parameters), unevalParams);

	}

}
