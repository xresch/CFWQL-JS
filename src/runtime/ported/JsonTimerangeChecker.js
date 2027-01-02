/**************************************************************************************************************
 * Auxiliary class that is used to check if one or more JsonObjects are in a specified time range.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2022
 *
 * @license MIT-License
 **************************************************************************************************************/
import { SimpleDateFormat } from "../java/JavaTime.js";
import { Strings } from "../java/JavaUtils.js";

export class JsonTimerangeChecker {

	fieldname = null;
	timeformat = null;
	earliestMillis = 0;
	latestMillis = 0;

	epochFieldName = null;

	simpleDateFormat = null;
	zone = null;

	/*****************************************************************************************
	 *
	 * @param fieldname the name of the field containing time
	 * @param timeformat the format of the time. use "epoch" for eopch time in millis, any other
	 *        string will be used as a date format string by SimpleDateFormat
	 * @param earliestMillis earliest time in epoch milliseconds
	 * @param latestMillis latest time in epoch milliseconds
	 * @param zone (optional) the time zone used for the time conversion
	 *****************************************************************************************/
	constructor(fieldname, timeformat, earliestMillis, latestMillis, zone = null) {

		this.fieldname       = fieldname;
		this.timeformat      = timeformat;
		this.earliestMillis  = earliestMillis;
		this.latestMillis    = latestMillis;
		this.zone = zone;

		if(!(timeformat === "epoch")) {
			this.simpleDateFormat = new SimpleDateFormat(timeformat);
		}


	}

	/************************************************************
	 * Set a fieldname that should be added to the object and
	 * will contain the epoch time that was extracted from a
	 * date string.
	 ************************************************************/
	epochAsNewField(newFieldname) {
		this.epochFieldName = newFieldname;
		return this;
	}
	/************************************************************
	 * Check if the specified JsonObject is in the timerange.
	 * Always returns true if the specified fieldname is null or empty.
	 * Returns false on parsing error.
	 * @param object to check if it is in the time range
	 * @param returnTrueOnNull if null values should be considered in range
	 * @return
	 ************************************************************/
	isInTimerange(object, returnTrueOnNull) {

		if (Strings.isNullOrEmpty(this.fieldname)) {
			return true;
		}


		const element = object.get(this.fieldname);
		if(element == null || element.isJsonNull()) {
			return (returnTrueOnNull) ? true : false;
		}

		let time;
		if((this.timeformat === "epoch")) {
			time = element.getAsLong();
		}else {
			const timeString = element.getAsString();
			time = this.simpleDateFormat.parse(timeString).getTime();

			if(this.zone != null) {
				//convert from local time to UTC
				time = time - this.zone.getOffset(time);
			}
			if(this.epochFieldName != null) {
				object.addProperty(this.epochFieldName, time);
			}
		}

		return (time >= this.earliestMillis && time <= this.latestMillis ) ? true : false;
	}


}
