/**************************************************************************************************************
 * The function earliest(): returns the start of the selected time frame.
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

export class CFWQueryFunctionEarliest extends CFWQueryFunction {


	static FUNCTION_NAME = "earliest";

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionEarliest.FUNCTION_NAME;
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
		return CFWQueryFunctionEarliest.FUNCTION_NAME+"(format, useUTC)";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns earliest time as epoch time or in a specific format. ";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>format:&nbsp;</b>(Optional)The format the returned time should have. Default is null, what returns epoch time in milliseconds. (Example: yyyy-MM-dd'T'HH:mm:ss.SSSZ)</p>"
			 + "<p><b>useUTC:&nbsp;</b>(Optional). Default is false, the time zone of the browser will be used. If set to true, the time will be formatted in UTC."
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionEarliest.FUNCTION_NAME+".html");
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

		//----------------------------------
		// Default Params
		const size = parameters.size();

		let dateformat = null;
		let useUTC = false;

		//----------------------------------
		// Get Format
		if(size > 0) {
			const formatValue = parameters.get(0);
			if(formatValue.isString()) { dateformat = formatValue.getAsString(); };

			//----------------------------------
			// Get useUTC
			if(size > 1) {
				const useUTCValue = parameters.get(1);
				if(useUTCValue.isBoolOrBoolString()) { useUTC = useUTCValue.getAsBoolean(); };
			}
		}

		//----------------------------------
		// Create Time and Format
		const millis = this.context.getEarliestMillis();
		if(dateformat == null) {
			return QueryPartValue.newNumber(millis);
		}else {
			const zonedTime = CFW.Time.zonedTimeFromEpoch(millis);

			let offset = 0;
			if(!useUTC) {
				offset = this.context.getTimezoneOffsetMinutes();
			}

			const dateFormatted = CFW.Time.formatDate(zonedTime, dateformat, offset);
			return QueryPartValue.newString(dateFormatted);
		}

	}

}
