/**************************************************************************************************************
 * Collection of static methods to handle time.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { Calendar, DateTimeFormatter, Duration, Instant, SimpleDateFormat, TimeZone, Timestamp, ZoneId, ZoneOffset } from "../java/JavaTime.js";
import { System } from "../java/JavaUtils.js";
import { XRTimeUnit } from "./XRTimeUnit.js";

export class XRTime {

	static FORMAT_TIMESTAMP = "yyyy-MM-dd'T'HH:mm:ss.SSS"; // IMPORTANT: DO NOT CHANGE THIS
	static FORMAT_TIMESTAMP_READABLE = "yyyy-MM-dd HH:mm"; // IMPORTANT: DO NOT CHANGE THIS
	static FORMAT_ISO8601_DATE = "yyyy-MM-dd";

	// getters, as the time zone can be changed
	static get machineTimezone() { return TimeZone.getDefault(); }

	static baseMillis = System.currentTimeMillis();
	static baseNanos = System.nanoTime();

	static get formatterTimestamp() { return DateTimeFormatter.ofPattern(XRTime.FORMAT_TIMESTAMP).withZone(XRTime.machineTimezone.toZoneId()); }
	static get formatterISODate() { return DateTimeFormatter.ofPattern(XRTime.FORMAT_ISO8601_DATE).withZone(XRTime.machineTimezone.toZoneId()); }

	static SECONDS_OF_1MIN = 60;
	static SECONDS_OF_5MIN = 60 * 5;
	static SECONDS_OF_10MIN = 60 * 10;
	static SECONDS_OF_15MIN = 60 * 15;
	static SECONDS_OF_60MIN = 60 * 60;

	static AGE_OUT_GRANULARITIES = [
			  XRTime.SECONDS_OF_1MIN
			, XRTime.SECONDS_OF_5MIN
			, XRTime.SECONDS_OF_10MIN
			, XRTime.SECONDS_OF_15MIN
			, XRTime.SECONDS_OF_60MIN
			];

	timeZone = TimeZone.getTimeZone(ZoneId.systemDefault());

	/********************************************************************************************
	 * Returns a local date from epoch milliseconds with system default timezone.
	 ********************************************************************************************/
	static zonedTimeFromEpoch(epochMilliseconds, zoneID = XRTime.machineTimezone.toZoneId()) {
		const instant = Instant.ofEpochMilli(epochMilliseconds);
		const zonedDateTime = instant.atZone(zoneID);
		return zonedDateTime;

	}

	/********************************************************************************************
	 * Returns a local date from epoch milliseconds with time zone UTC.
	 ********************************************************************************************/
	static zonedTimeFromEpochUTC(epochMilliseconds) {
		return XRTime.zonedTimeFromEpoch(epochMilliseconds, ZoneOffset.UTC);
	}

	/********************************************************************************************
	 * Returns the time zone of the client.
	 * @param timezoneOffsetMinutes as returned by new Date().getTimezoneOffset(), or null for the
	 *        time zone of the browser
	 ********************************************************************************************/
	static getClientZone(timezoneOffsetMinutes) {
		return (timezoneOffsetMinutes == null) ? ZoneId.BROWSER : ZoneOffset.ofTotalSeconds(timezoneOffsetMinutes * -60);
	}

	/********************************************************************************************
	 * Replaces timeframe placeholders in strings, for example $earliest$ or $latest_Y$.
	 *
	 * @param timezoneOffsetMinutes offset for the clients time zone, null for the one of the browser.
	 * You can use the following in javascript to get this value:
	 * 		var timeZoneOffset = new Date().getTimezoneOffset();
	 *
	 ********************************************************************************************/
	static replaceTimeframePlaceholders(value, earliest, latest, timezoneOffsetMinutes) {

		if(value == null || !value.includes("$")) { return value; }

		//--------------------------------
		// Replace Epoch millis
		value = value
				.replaceAll("$earliest$", earliest)
				.replaceAll("$latest$", latest);

		//--------------------------------
		// Replace Earliest and Latest
		const zone = XRTime.getClientZone(timezoneOffsetMinutes);
		for(const [name, millis] of [["earliest", earliest], ["latest", latest]]) {

			if(!value.includes("$"+name+"_")) { continue; }

			const zoned = XRTime.zonedTimeFromEpoch(millis, zone);
			value = value
					.replaceAll("$"+name+"_Y$", zoned.getYear())
					.replaceAll("$"+name+"_M$", zoned.getMonthValue())
					.replaceAll("$"+name+"_D$", zoned.getDayOfMonth())
					.replaceAll("$"+name+"_h$", zoned.getHour())
					.replaceAll("$"+name+"_m$", zoned.getMinute())
					.replaceAll("$"+name+"_s$", zoned.getSecond())
					.replaceAll("$"+name+"_ms$", Math.trunc(zoned.getNano() / 1000000));
		}

		return value;
	}

	/********************************************************************************************
	 * Parses a time string as UTC time and returns epoch milliseconds.
	 * @param formatPattern of SimpleDateFormat, like "yyyy-MM-dd'T'HH:mm:ss.SSS"
	 * @param parseThis the string to parse
	 *
	 * @throws ParseException
	 ********************************************************************************************/
	static parseTime(formatPattern, parseThis) {

		// Using SimpleDateFormat because DateTimeFormatter is implemented so that it is hard to
		// to work with variable patterns
		const sdf = new SimpleDateFormat(formatPattern);
		sdf.setTimeZone(TimeZone.getTimeZone("UTC"));
		return sdf.parse(parseThis).getTime();

	}



	/********************************************************************************************
	 *
	 *
	 ********************************************************************************************/
	static getMachineTimeZone() {
		return XRTime.machineTimezone;
	}

	/********************************************************************************************
	 * Returns an offset similar to what you will get from javascript:
	 *     var timeZoneOffset = new Date().getTimezoneOffset();
	 * The offset will represent minutes you have to add to a time to get UTC, e.g. GMT+2 will
	 * result in -120.
	 *
	 * @return offset in minutes for the machine
	 ********************************************************************************************/
	static getMachineTimeZoneOffSetMinutes() {
		const offsetMillis = XRTime.getMachineTimeZone().getOffset(System.currentTimeMillis());

		return ( -1 * XRTimeUnit.m.convert(offsetMillis) );

	}



	/********************************************************************************************
	 * Get a string representation of the epoch millis in the format  "yyyy-MM-dd'T'HH:mm:ss.SSS".
	 ********************************************************************************************/
	static formatMillisAsTimestamp(timeMillis) {

		return XRTime.formatterTimestamp.format(
				XRTime.zonedTimeFromEpochUTC(timeMillis)
			);
	}


	/********************************************************************************************
	 * Get a string representation of the date in the given format
	 * @param zone (optional) the time zone, either a ZoneId or a value for getClientZone()
	 ********************************************************************************************/
	static formatDate(date, timeFormat, zone = XRTime.machineTimezone.toZoneId()) {

		if(!(zone instanceof ZoneId)) { zone = XRTime.getClientZone(zone); }

		const formatter = DateTimeFormatter.ofPattern(timeFormat).withZone(zone);

		return formatter.format(date);
	}

	/********************************************************************************************
	 * Return a new instance of Timestamp with the given offset from the current time.
	 * Use positive values to go to the future, use negative values to go to the past.
	 * @return timestamp
	 ********************************************************************************************/
	static getCurrentTimestampWithOffset(years, months, days, hours, minutes) {
		return XRTime.offsetTimestamp(new Timestamp(System.currentTimeMillis()), years, months, days, hours, minutes);
	}

	/********************************************************************************************
	 * Return a new instance of Timestamp with an offset starting from the given timestamp.
	 * Use positive values to go to the future, use negative values to go to the past.
	 * @return timestamp
	 ********************************************************************************************/
	static offsetTimestamp(timestamp, years, months, days, hours = 0, minutes = 0, seconds = 0, milliseconds = 0) {

		return new Timestamp(
				XRTime.offsetTime(timestamp.getTime(), years, months, days, hours, minutes, seconds, milliseconds)
			);
	}

	/********************************************************************************************
	 * Return time in millis with an offset starting from the given time.
	 * Use positive values to go to the future, use negative values to go to the past.
	 * @return time in epoch milliseconds
	 ********************************************************************************************/
	static offsetTime(timeMillis, years, months, days, hours = 0, minutes = 0, seconds = 0, milliseconds = 0) {

		const calendar = Calendar.getInstance();

		calendar.setTimeInMillis(timeMillis);
		calendar.add(Calendar.YEAR, years);
		calendar.add(Calendar.MONTH, months);
		calendar.add(Calendar.DAY_OF_YEAR, days);
		calendar.add(Calendar.HOUR_OF_DAY, hours);
		calendar.add(Calendar.MINUTE, minutes);
		calendar.add(Calendar.SECOND, seconds);
		calendar.add(Calendar.MILLISECOND, milliseconds);

		return calendar.getTimeInMillis();
	}

	/********************************************************************************************
	 * Returns the number of seconds between two epoch
	 * @return string
	 ********************************************************************************************/
	static calculateSecondsBetween(earliestMillis, latestMillis) {
		const d = Duration.between(Instant.ofEpochMilli(earliestMillis), Instant.ofEpochMilli(latestMillis));

		const seconds = Math.trunc(d.toMillis() / 1000);

		return seconds;
	}

	/********************************************************************************************
	 * Returns an interval string like "15s", "5m" or "1h".
	 * @param earliestMillis
	 * @param latestMillis
	 * @param maxPoints max number of datapoints for the given interval
	 * @param separator (optional)will be put in between the amount and the time unit
	 * @return string
	 ********************************************************************************************/
	static calculateDatapointInterval(earliestMillis, latestMillis, maxPoints, separator) {

		const s = (separator != null) ? separator : "";

		const seconds = XRTime.calculateSecondsBetween(earliestMillis, latestMillis);

		if((Math.trunc(seconds / 15)) < maxPoints) { return "15"+s+"s"; }
		else if((Math.trunc(seconds / 30)) < maxPoints) { return "30"+s+"s"; }
		else if((Math.trunc(seconds / 60)) < maxPoints) { return "1"+s+"m"; }
		else if((Math.trunc(seconds / 120)) < maxPoints) { return "2"+s+"m"; }
		else if((Math.trunc(seconds / 300)) < maxPoints) { return "5"+s+"m"; }
		else if((Math.trunc(seconds / 600)) < maxPoints) { return "10"+s+"m"; }
		else if((Math.trunc(seconds / 900)) < maxPoints) { return "15"+s+"m"; }
		else if((Math.trunc(seconds / 1200)) < maxPoints) { return "20"+s+"m"; }
		else if((Math.trunc(seconds / 1800)) < maxPoints) { return "30"+s+"m"; }
		else if((Math.trunc(seconds / 3600)) < maxPoints) { return "1"+s+"h"; }
		else if((Math.trunc(seconds / (3600*2)) ) < maxPoints) { return "2"+s+"h"; }
		else if((Math.trunc(seconds / (3600*4)) ) < maxPoints) { return "4"+s+"h"; }
		else if((Math.trunc(seconds / (3600*6)) ) < maxPoints) { return "6"+s+"h"; }
		else if((Math.trunc(seconds / (3600*12)) ) < maxPoints) { return "12"+s+"h"; }
		else if((Math.trunc(seconds / (3600*24)) ) < maxPoints) { return "24"+s+"h"; }

		return "7"+s+"d";
	}



}
