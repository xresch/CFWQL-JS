/**************************************************************************************************************
 * The function intervalpoints(): sets the maximum number of data points for interval() and intervalunit().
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

export class CFWQueryFunctionIntervalPoints extends CFWQueryFunction {


	static FIELDNAME_META_INTERVALPOINTS = "cfw-intervalMaxPoints";

	static FUNCTION_NAME = "intervalpoints";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionIntervalPoints.FUNCTION_NAME;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_TIME);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionIntervalPoints.FUNCTION_NAME+"(maxPoints)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sets the maximum amount of datapoints for the functions interval() and intervalunit(). ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return   "<ul>"
				+"<li><b>maxPoints:&nbsp;</b> Maximum number of points for interval calculations.</li>"
				+"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionIntervalPoints.FUNCTION_NAME+".html");
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	supportsAggregation() {
		return false;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	aggregate(object, parameters) {
		// not supported
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(object, parameters, unevalParams) {

		if( !parameters.isEmpty() ) {

			const value = parameters.get(0);

			if(value.isNumberOrNumberString()) {
				this.context.addMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS, value.getAsInteger());
			}
		}

		return QueryPartValue.newNull();
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	static getMaxDatapoints(context) {

		let maxDatapoints = 150;

		if(context.hasMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS)) {
			const element = context.getMetadata(CFWQueryFunctionIntervalPoints.FIELDNAME_META_INTERVALPOINTS);
			maxDatapoints = element.getAsInt();
		}

		return maxDatapoints;
	}


}
