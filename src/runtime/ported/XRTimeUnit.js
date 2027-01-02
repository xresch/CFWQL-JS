/**************************************************************************************************************
 * The mother of all time enumerations! :-P
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2026
 *
 * @license MIT License
 **************************************************************************************************************/
import { TreeSet } from "../java/JavaCollections.js";
import { JavaEnum } from "../java/JavaEnum.js";
import { Calendar, ChronoUnit } from "../java/JavaTime.js";
import { System, TimeUnit } from "../java/JavaUtils.js";

export class XRTimeUnit extends JavaEnum {

	//  ns("nanosecond" 	TimeUnit.NANOSECONDS 	ChronoUnit.NANOS 	null)
	// us("microsecond" TimeUnit.MICROSECONDS 	ChronoUnit.MICROS 	null)
	 static ms = new XRTimeUnit("ms", 0, "milliseconds", TimeUnit.MILLISECONDS, ChronoUnit.MILLIS, Calendar.MILLISECOND);
	 static s = new XRTimeUnit("s", 1, "seconds", TimeUnit.SECONDS, ChronoUnit.SECONDS, Calendar.SECOND);
	 static m = new XRTimeUnit("m", 2, "minutes", TimeUnit.MINUTES, ChronoUnit.MINUTES, Calendar.MINUTE);
	 static h = new XRTimeUnit("h", 3, "hours", TimeUnit.HOURS, ChronoUnit.HOURS, Calendar.HOUR_OF_DAY);
	 static d = new XRTimeUnit("d", 4, "days", TimeUnit.DAYS, ChronoUnit.DAYS, Calendar.DAY_OF_YEAR);
	 static M = new XRTimeUnit("M", 5, "months", null, ChronoUnit.MONTHS, Calendar.MONTH);
	 static y = new XRTimeUnit("y", 6, "years", null, ChronoUnit.YEARS, Calendar.YEAR);

	//==============================
	// Caches
	static enumNames = null;
	static optionsString = null;
	static optionsHTMLList = null;

	//==============================
	// Fields
	_longName = null;
	_timeUnit = null;
	_chronoUnit = null;
	_calendarUnit = null;

	constructor(enumName, ordinal, longName, timeUnit, chronoUnit, calendarUnit) {
		super(enumName, ordinal);
		this._longName = longName;
		this._timeUnit = timeUnit;
		this._chronoUnit = chronoUnit;
		this._calendarUnit = calendarUnit;
	}

	longName() { return this._longName; }
	toMillis(amount = 1) { return amount * this._chronoUnit.getDuration().toMillis(); }
	/********************************************************************************************
	 * Returns a set with all names
	 ********************************************************************************************/
	static getNames() {
		if(XRTimeUnit.enumNames == null) {
			XRTimeUnit.enumNames = new TreeSet();

			for(const unit of XRTimeUnit.values()) {
				XRTimeUnit.enumNames.add(unit.name());
			}
		}
		return XRTimeUnit.enumNames;
	}

	/********************************************************************************************
	 * Returns a set with all names
	 ********************************************************************************************/
	static getOptionsHTMLList() {
		if(XRTimeUnit.optionsHTMLList == null) {
			XRTimeUnit.optionsHTMLList = "<ul>";
			for(const unit of XRTimeUnit.values()) {
				XRTimeUnit.optionsHTMLList += "<li><b>"+unit.name()+":&nbsp</b>"+unit.longName()+"</li>";
			}
			XRTimeUnit.optionsHTMLList += "</ul>";
		}
		return XRTimeUnit.optionsHTMLList;
	}
	/********************************************************************************************
	 * Return time with an offset starting from the given time.
	 * Use positive values to go to the future, use negative values to go to the past.
	 * @param epochMillis the time in milliseconds which should be offset.
	 * @param amount to offset for the selected time unit.
	 * @return offset time in epoch milliseconds
	 ********************************************************************************************/
	static has(enumName) {
		return XRTimeUnit.getNames().contains(enumName);
	}

	/********************************************************************************************
	 * Return time with an offset starting from the given time.
	 * Use positive values to go to the future, use negative values to go to the past.
	 * @param epochMillis the time in milliseconds which should be offset. If null takes current time.
	 * @param amount to offset for the selected time unit.
	 * @return offset time in epoch milliseconds
	 ********************************************************************************************/
	offset(epochMillis, amount) {

		if(epochMillis == null) {
			epochMillis = System.currentTimeMillis();
		}

		const calendar = Calendar.getInstance();

		calendar.setTimeInMillis(epochMillis);
		calendar.add(this._calendarUnit, amount);

		return calendar.getTimeInMillis();
	}

	/********************************************************************************************
	 * Return time rounded to certain values.
	 * @param epochMillis the time in milliseconds which should be rounded.
	 * @param amount to round to.
	 * @return offset time in epoch milliseconds
	 ********************************************************************************************/
	round(epochMillis, amount) {

		const calendar = Calendar.getInstance();

		calendar.setTimeInMillis(epochMillis);

		const unit = this._calendarUnit;

		// don't round on days of month, will shift more values to 07th and reduce on 28th
//			if(unit == Calendar.DAY_OF_YEAR) {
//				unit = Calendar.DAY_OF_MONTH;
//			}
		const valueToRound = calendar.get(unit);


		const modulo = (valueToRound % amount);

		if(modulo !== 0) {

			// decide to round up or down
			let diff = 0;
			if(modulo < Math.fround(Math.fround(amount) / 2)) {
				diff = modulo*-1;
			}else {
				diff = amount - modulo;
			}

			calendar.add(this._calendarUnit, diff);

		}
		this.truncateCalendar(calendar);

		return calendar.getTimeInMillis();
	}

	/********************************************************************************************
	 * Truncates every time unit which is lower than this time unit.
	 * For Example, if time unit is minute, it will truncate seconds and below.
	 * @param epochMillis the time in milliseconds which should be truncated.
	 * @return truncated time in epoch milliseconds
	 ********************************************************************************************/
	truncate(epochMillis) {

		const calendar = Calendar.getInstance();
		calendar.setTimeInMillis(epochMillis);
		this.truncateCalendar(calendar);

		return calendar.getTimeInMillis();
	}

	/********************************************************************************************
	 * Truncates every time unit which is lower than this time unit.
	 * For Example, if time unit is minute, it will truncate seconds and below.
	 * @param calendar which time should be truncated
	 * @return nothing
	 ********************************************************************************************/
	truncateCalendar(calendar) {
		switch(this) {
			case XRTimeUnit.y:	 calendar.set(Calendar.MONTH, 0);
			case XRTimeUnit.M:	 calendar.set(Calendar.DAY_OF_MONTH, 0);
			case XRTimeUnit.d:	 calendar.set(Calendar.HOUR_OF_DAY, 0);
			case XRTimeUnit.h:	 calendar.set(Calendar.MINUTE, 0);
			case XRTimeUnit.m:	 calendar.set(Calendar.SECOND, 0);
			case XRTimeUnit.s:	 calendar.set(Calendar.MILLISECOND, 0);
			default: break;

		}
	}

	/********************************************************************************************
	 * Return the difference of two times.
	 * The returned time will be the difference of the two times in the selected time unit.
	 * @param earlier the time in milliseconds of the earlier time
	 * @param later the time in milliseconds of the later time
	 * @return truncated time in epoch milliseconds
	 ********************************************************************************************/
	difference(earlier, later) {

		if(earlier === later) {
			return 0;
		}

		const diff = later - earlier;

		return this.convertPrecise(diff);
	}


	/********************************************************************************************
	 * Converts the given milliseconds to a representation of the selected time unit.
	 * @param millis the time in milliseconds of the earlier time
	 * @return float value representing milliseconds
	 ********************************************************************************************/
	convertPrecise(millis) {

		// calculated as float like the original
		return Math.fround( Math.fround(millis) / Math.fround(this.toMillis()) );
	}

	/********************************************************************************************
	 * Converts the given milliseconds to a representation of the selected time unit.
	 * @param millis the time in milliseconds of the earlier time
	 * @return long value representing milliseconds, rounding towards zero will occur
	 ********************************************************************************************/
	convert(millis) {

		return Math.trunc(millis / this.toMillis());
	}


}
