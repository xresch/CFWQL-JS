/**************************************************************************************************************
 * The function timeformat(): converts a time into text.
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
import { DateTimeFormatter, LocalDate } from "../runtime/java/JavaTime.js";

export class CFWQueryFunctionTimeFormat extends CFWQueryFunction {

	static FUNCTION_NAME = "timeformat";

	now = LocalDate.now();
	formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd");
	formattedDate = this.now.format(this.formatter);
	parsedDate = LocalDate.parse(this.formattedDate, this.formatter);

	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return CFWQueryFunctionTimeFormat.FUNCTION_NAME;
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
		return CFWQueryFunctionTimeFormat.FUNCTION_NAME+"(format, epochMillis, useUTC)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Returns time formatted as a string.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>format:&nbsp;</b>(Optional)The format the returned time should have.</p>"
			  +"<p><b>epochMillis:&nbsp;</b>(Optional)The time to be formatted in epoch milliseconds.</p>"
			  +"<p><b>useUTC:&nbsp;</b>(Optional). Default is false, the time zone of the browser will be used. If set to true, the time will be formatted in UTC."
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_"+CFWQueryFunctionTimeFormat.FUNCTION_NAME+".html");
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
		// Initialize
		const paramCount = parameters.size();
		if(paramCount < 2) {
			return QueryPartValue.newNull();
		}

		let dateformat = null;
		let epochMillis = -1;
		let useUTC = false;

		//----------------------------------
		// Get dateformat
		const formatValue = parameters.get(0);
		if(formatValue.isString()) {
			dateformat = formatValue.getAsString();
		} else {
			return QueryPartValue.newNull();
		}


		//----------------------------------
		// Get epochMillis

		if(paramCount >= 2) {
			const epochValue = parameters.get(1);
			if(epochValue.isNumberOrNumberString()) {
				epochMillis = epochValue.getAsLong();
			} else {
				return QueryPartValue.newNull();
			}

			//----------------------------------
			// Get useUTC
			if(paramCount >= 3) {
				const useUTCValue = parameters.get(2);
				if(useUTCValue.isBoolOrBoolString()) {
					useUTC = useUTCValue.getAsBoolean();
				}
			}
		}

		//----------------------------------
		// Create Time and Format
		const zonedTime = CFW.Time.zonedTimeFromEpoch(epochMillis);

		let offset = 0;
		if(!useUTC) {
			offset = this.context.getTimezoneOffsetMinutes();
		}

		const dateFormatted = CFW.Time.formatDate(zonedTime, dateformat, offset);
		return QueryPartValue.newString(dateFormatted);

	}

}
