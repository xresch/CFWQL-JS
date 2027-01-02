/**************************************************************************************************************
 * The function interval(): returns the amount of an interval that fits to the selected time frame.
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
import { Integer } from "../runtime/java/JavaNumbers.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";

export class CFWQueryFunctionInterval extends CFWQueryFunction {


	static FUNCTION_NAME = "interval";
	static TAGS = ["time"];

	cachedAmount = -1;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryFunctionInterval.FUNCTION_NAME+"()";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns the amount of the auto detected interval, which is based on the selected time range. ";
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

		if(this.cachedAmount === -1) {

			//-------------------------------
			// Get Times
			const earliest = this.context.getEarliestMillis();
			const latest = this.context.getLatestMillis();

			//-------------------------------
			// Get maxDatapoints
			const maxDataPoints = CFWQueryFunctionIntervalPoints.getMaxDatapoints(this.context);

			//-------------------------------
			// Get Interval Amount
			const intervalString = CFW.Time.calculateDatapointInterval(earliest, latest, maxDataPoints, "-");
			const amountString = JavaRegex.split(intervalString, "-")[0];
			this.cachedAmount = Integer.parseInt(amountString);
		}

		return QueryPartValue.newNumber(this.cachedAmount);
	}
}
