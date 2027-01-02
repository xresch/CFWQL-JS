/**************************************************************************************************************
 * The function intervalunit(): returns the time unit of an interval that fits to the selected time frame.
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
import { CFWQueryFunctionIntervalPoints } from "./CFWQueryFunctionIntervalPoints.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionIntervalUnit extends CFWQueryFunction {


	static FUNCTION_NAME = "intervalunit";

	cachedUnit = null;

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionIntervalUnit.FUNCTION_NAME;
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
		return CFWQueryFunctionIntervalUnit.FUNCTION_NAME+"()";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the unit of the auto detected interval, which is based on the selected time range. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "&nbsp;";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionIntervalUnit.FUNCTION_NAME+".html");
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

		if(this.cachedUnit == null) {

			//-------------------------------
			// Get Times
			const earliest = this.context.getEarliestMillis();
			const latest = this.context.getLatestMillis();

			//-------------------------------
			// Get maxDatapoints
			const maxDataPoints = CFWQueryFunctionIntervalPoints.getMaxDatapoints(this.context);

			//-------------------------------
			// Get Unit
			const intervalString = CFW.Time.calculateDatapointInterval(earliest, latest, maxDataPoints, "-");
			this.cachedUnit = JavaRegex.split(intervalString, "-")[1];

		}

		return QueryPartValue.newString(this.cachedUnit);
	}

}
