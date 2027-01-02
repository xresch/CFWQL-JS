/**************************************************************************************************************
 * The function timeparse(): converts a text into a time.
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
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryFunctionTimeParse extends CFWQueryFunction {


	constructor(context) {
		super(context);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueName() {
		return "timeparse";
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
		return "timeparse(format, timeString)";
	}
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Parses time from a string representation and returns it as epoch milliseconds.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
				"<ul>"
				+"<li><b>format:&nbsp;</b>(Optional)The The format of the input string. (Example: yyyy-MM-dd'T'HH:mm:ss.SSSZ)</li>"
				+"<li><b>timeString:&nbsp;</b>(Optional). A string containing a time in the defined format.</li>"
			+ "</ul>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".functions", "function_timeparse.html");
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

		//----------------------------------
		// Check has Params
		if(size < 2) {
			return QueryPartValue.newNull();
		}


		//----------------------------------
		// Get Format
		let dateformat = null;

		const formatValue = parameters.get(0);
		if(formatValue.isString()) {
			dateformat = formatValue.getAsString();
		};


		//----------------------------------
		// Get time String
		let timeString = "";

		const timeStringValue = parameters.get(1);
		if(!timeStringValue.isNullOrEmptyString() && timeStringValue.isString()) {
			timeString = timeStringValue.getAsString();
		}else {
			return QueryPartValue.newNull();
		}


		//----------------------------------
		// Create Time and Format
		const millis = this.context.getEarliestMillis();
		if(dateformat == null) {
			return QueryPartValue.newNumber(millis);
		}else {
			let epochMillis;

			try {
				epochMillis = CFW.Time.parseTime(dateformat, timeString);
				return QueryPartValue.newNumber(epochMillis);
			}catch(e) {
				if(e instanceof ParseException) {
					return QueryPartValue.newBoolean(false);
				}else {
					throw e;
				}
			}

		}

	}

}
