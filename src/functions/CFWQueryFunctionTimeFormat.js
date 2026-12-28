import { CFWQueryFunction } from "../core/CFWQueryFunction.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { TreeSet } from "../runtime/java/JavaCollections.js";
import { DateTimeFormatter, LocalDate } from "../runtime/java/JavaTime.js";

/**************************************************************************************************************
 * Port of the Java class CFWQueryFunctionTimeFormat of the Core Framework.
 *
 * @license MIT-License
 **************************************************************************************************************/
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
		return CFWQueryFunctionTimeFormat.FUNCTION_NAME+"(format, epochMillis, useClientTimezone)";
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
			  +"<p><b>useClientTimezone:&nbsp;</b>(Optional). Default is false, UTC format will be used. If set to true, the time zone of the client will be used."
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
		let useClientTimezone = false;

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
			// Get useClientTimezone
			if(paramCount >= 3) {
				const timezoneValue = parameters.get(2);
				if(timezoneValue.isBoolOrBoolString()) {
					useClientTimezone = timezoneValue.getAsBoolean();
				}
			}
		}

		//----------------------------------
		// Create Time and Format
		const zonedTime = CFW.Time.zonedTimeFromEpoch(epochMillis);

		let offset = 0;
		if(useClientTimezone) {
			offset = this.context.getTimezoneOffsetMinutes();
		}

		const dateFormatted = CFW.Time.formatDate(zonedTime, dateformat, offset);
		return QueryPartValue.newString(dateFormatted);

	}

}
