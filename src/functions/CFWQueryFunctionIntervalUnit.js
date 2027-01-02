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
import { CFWQueryFunctionIntervalPoints } from "./CFWQueryFunctionIntervalPoints.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionIntervalUnit extends CFWQueryFunction {


	static FUNCTION_NAME = "intervalunit";
	static TAGS = ["time"];

	cachedUnit = null;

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
