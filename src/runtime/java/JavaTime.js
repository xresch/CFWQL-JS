/**************************************************************************************************************
 * JavaScript counterparts of the Java classes for dates and times.
 *
 * Differences to Java:
 *   - Names of months and weekdays are always in English.
 *   - The Gregorian calendar is used for all dates, Java uses the Julian calendar for dates before 1582.
 *   - The first day of the week is taken from the language of the browser.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 *
 * @license MIT-License
 **************************************************************************************************************/
import { DateTimeException, DateTimeParseException, IllegalArgumentException, ParseException } from "./JavaExceptions.js";
import { JavaEnum } from "./JavaEnum.js";

const MILLIS_SECOND = 1000;
const MILLIS_MINUTE = 60000;
const MILLIS_HOUR = 3600000;
const MILLIS_DAY = 86400000;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function floorMod(value, divisor) { return ((value % divisor) + divisor) % divisor; }

/** Milliseconds as if the given date and time would be UTC. Month starts with 0, values out of range are moved. */
function toUTCMillis(year, month, day, hour = 0, minute = 0, second = 0, millis = 0) {
	const date = new Date(0);
	date.setUTCFullYear(year, month, 1);
	return date.getTime() + (day - 1) * MILLIS_DAY + hour * MILLIS_HOUR + minute * MILLIS_MINUTE + second * MILLIS_SECOND + millis;
}

function daysOfMonth(year, month) { return new Date(toUTCMillis(year, month + 1, 0)).getUTCDate(); }

//#############################################################################################################
// Weeks
//#############################################################################################################
class WeekDefinition {

	/** firstDay: 0 is Sunday, 1 is Monday ... */
	constructor(firstDay, minimalDays) {
		this.firstDay = firstDay;
		this.minimalDays = minimalDays;
	}

	/******************************************************************************************************
	 * Reads the definition for the language of the browser, uses ISO weeks if it is not available.
	 ******************************************************************************************************/
	static getDefault() {
		if(WeekDefinition.instance == null) {
			WeekDefinition.instance = new WeekDefinition(1, 4);
			try {
				const locale = new Intl.Locale(new Intl.DateTimeFormat().resolvedOptions().locale).maximize();
				const info = locale.getWeekInfo?.() ?? locale.weekInfo;
				if(info != null) {
					WeekDefinition.instance = new WeekDefinition(info.firstDay % 7, info.minimalDays ?? WeekDefinition.minimalDaysOf(locale.region));
				}
			}catch(e) { /* keep ISO */ }
		}
		return WeekDefinition.instance;
	}

	/** Newer browsers do not provide the minimal days anymore. Regions with the ISO rule according to CLDR. */
	static minimalDaysOf(region) {
		const isoRegions = "AD AN AT AX BE BG CH CZ DE DK EE ES FI FJ FO FR GB GF GG GI GP GR HU IE IM IS IT JE LI LT LU MC MQ NL NO PL RE RU SE SJ SK SM VA";
		return isoRegions.split(" ").includes(region) ? 4 : 1;
	}

	/** UTC milliseconds of the first day of the first week of the year. */
	startOfYear(year) {
		const firstOfJanuary = toUTCMillis(year, 0, 1);
		const daysIntoWeek = floorMod(new Date(firstOfJanuary).getUTCDay() - this.firstDay, 7);
		const isFirstWeek = (7 - daysIntoWeek) >= this.minimalDays;
		return firstOfJanuary + ((isFirstWeek ? 0 : 7) - daysIntoWeek) * MILLIS_DAY;
	}

	/** Returns the year the week belongs to, and the number of the week. */
	resolve(localMillis) {
		let year = new Date(localMillis).getUTCFullYear();
		if(localMillis >= this.startOfYear(year + 1)) { year++; }
		else if(localMillis < this.startOfYear(year)) { year--; }
		return { year: year, week: Math.floor((localMillis - this.startOfYear(year)) / (7 * MILLIS_DAY)) + 1 };
	}
}

/** Sets how weeks are counted. firstDay: 0 is Sunday, 1 is Monday. Without parameters the default is used again. */
export function setWeekDefinition(firstDay, minimalDays) {
	WeekDefinition.instance = (firstDay == null) ? null : new WeekDefinition(firstDay, minimalDays);
}

//#############################################################################################################
// Zones
//#############################################################################################################
export class ZoneId {

	static formatters = new Map();

	constructor(id) { this.id = id; }

	/** The time zone of the browser, with its daylight saving time. */
	static BROWSER = new ZoneId(null);

	/** Zone used if nothing else is defined, null for UTC. */
	static defaultZone = null;

	/******************************************************************************************************
	 * The zone in which the query engine calculates. Like in the Java project this is UTC by default (setting
	 * cfw_jvm_timezone), so that a query returns the same on every computer.
	 ******************************************************************************************************/
	static systemDefault() { return ZoneId.defaultZone ?? ZoneOffset.UTC; }

	/******************************************************************************************************
	 * @param id for example "UTC", "Europe/Zurich" or "+02:00". "local" is the zone of the browser.
	 ******************************************************************************************************/
	static setSystemDefault(id) { ZoneId.defaultZone = (id === "local") ? ZoneId.BROWSER : ZoneId.of(id); }

	static of(id) {
		if(id === "Z" || id === "UTC" || id === "GMT" || id === "UT") { return new ZoneOffset(0, id); }

		const offset = /^(?:UTC|GMT|UT)?([+-])(\d{1,2})(?::?(\d{2}))?$/.exec(id);
		if(offset != null) {
			const seconds = parseInt(offset[2], 10) * 3600 + parseInt(offset[3] ?? "0", 10) * 60;
			return ZoneOffset.ofTotalSeconds((offset[1] === "-") ? -seconds : seconds);
		}

		try {
			ZoneId.getFormatter(id);
		}catch(e) {
			throw new DateTimeException("Unknown time-zone ID: "+id);
		}
		return new ZoneId(id);
	}

	static getFormatter(id) {
		if(!ZoneId.formatters.has(id)) {
			ZoneId.formatters.set(id, new Intl.DateTimeFormat("en-US", {
				  timeZone: id, hourCycle: "h23", era: "short"
				, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric"
			}));
		}
		return ZoneId.formatters.get(id);
	}

	getId() { return this.id ?? new Intl.DateTimeFormat().resolvedOptions().timeZone; }
	toString() { return this.getId(); }

	/** Returns the difference to UTC in milliseconds at the given time. */
	getOffset(epochMillis) {

		if(this.id == null) { return new Date(epochMillis).getTimezoneOffset() * -MILLIS_MINUTE; }

		const parts = {};
		for(const part of ZoneId.getFormatter(this.id).formatToParts(new Date(epochMillis))) { parts[part.type] = part.value; }
		const year = (parts.era === "BC") ? 1 - Number(parts.year) : Number(parts.year);
		const local = toUTCMillis(year, Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
		return local - Math.floor(epochMillis / 1000) * 1000;
	}

	/******************************************************************************************************
	 * Converts the time shown on a clock to the time since epoch.
	 * Times that exist twice(end of daylight saving) are the later ones, times that do not exist are moved
	 * forward, like in java.util.Calendar.
	 ******************************************************************************************************/
	toEpochMillis(localMillis) {
		const before = this.getOffset(localMillis - MILLIS_DAY);
		const after = this.getOffset(localMillis + MILLIS_DAY);
		if(before === after) {
			const middle = localMillis - this.getOffset(localMillis - before);
			return (middle + this.getOffset(middle) === localMillis) ? middle : localMillis - before;
		}

		const withAfter = localMillis - after;
		if(withAfter + this.getOffset(withAfter) === localMillis) { return withAfter; }
		return localMillis - before;
	}
}

export class ZoneOffset extends ZoneId {

	constructor(seconds, id = null) {
		super(id);
		this.seconds = seconds;
	}

	static ofTotalSeconds(seconds) {
		if(Math.abs(seconds) > 18 * 3600) { throw new DateTimeException("Zone offset not in valid range: -18:00 to +18:00"); }
		return new ZoneOffset(seconds);
	}

	getOffset() { return this.seconds * 1000; }
	toEpochMillis(localMillis) { return localMillis - this.seconds * 1000; }
	getId() { return this.id ?? formatOffset(this.seconds * 1000, true, "Z"); }
}
ZoneOffset.UTC = new ZoneOffset(0, "Z");

/** Creates offsets like +01:00 or +0100 */
function formatOffset(offsetMillis, hasColon, zero = null) {
	if(offsetMillis === 0 && zero != null) { return zero; }
	const minutes = Math.floor(Math.abs(offsetMillis) / MILLIS_MINUTE);
	return ((offsetMillis < 0) ? "-" : "+")
			+ String(Math.floor(minutes / 60)).padStart(2, "0") + (hasColon ? ":" : "") + String(minutes % 60).padStart(2, "0");
}

/**************************************************************************************************************
 * Counterpart of java.util.TimeZone.
 **************************************************************************************************************/
export class TimeZone {

	constructor(zoneId) { this.zoneId = zoneId; }

	static getDefault() { return new TimeZone(ZoneId.systemDefault()); }

	/** Unknown names are handled as GMT, like in Java. */
	static getTimeZone(zone) {
		if(zone instanceof ZoneId) { return new TimeZone(zone); }
		try {
			return new TimeZone(ZoneId.of(zone));
		}catch(e) {
			return new TimeZone(new ZoneOffset(0, "GMT"));
		}
	}

	getOffset(epochMillis) { return this.zoneId.getOffset(epochMillis); }
	toZoneId() { return this.zoneId; }
	getID() { return this.zoneId.getId(); }
}

//#############################################################################################################
// Units
//#############################################################################################################
export class Duration {

	constructor(millis) { this.millis = millis; }
	static between(start, end) { return new Duration(end.toEpochMilli() - start.toEpochMilli()); }
	static ofMillis(millis) { return new Duration(millis); }
	toMillis() { return Math.trunc(this.millis); }
}

export class ChronoUnit extends JavaEnum {

	static NANOS = new ChronoUnit("NANOS", 0, 1e-6);
	static MICROS = new ChronoUnit("MICROS", 1, 1e-3);
	static MILLIS = new ChronoUnit("MILLIS", 2, 1);
	static SECONDS = new ChronoUnit("SECONDS", 3, MILLIS_SECOND);
	static MINUTES = new ChronoUnit("MINUTES", 4, MILLIS_MINUTE);
	static HOURS = new ChronoUnit("HOURS", 5, MILLIS_HOUR);
	static HALF_DAYS = new ChronoUnit("HALF_DAYS", 6, 12 * MILLIS_HOUR);
	static DAYS = new ChronoUnit("DAYS", 7, MILLIS_DAY);
	static WEEKS = new ChronoUnit("WEEKS", 8, 7 * MILLIS_DAY);
	// average length, a year has 365.2425 days
	static MONTHS = new ChronoUnit("MONTHS", 9, 31556952000 / 12);
	static YEARS = new ChronoUnit("YEARS", 10, 31556952000);

	constructor(name, ordinal, millis) {
		super(name, ordinal);
		this.millis = millis;
	}

	getDuration() { return new Duration(this.millis); }
}

//#############################################################################################################
// Points in Time
//#############################################################################################################

/**************************************************************************************************************
 * Counterpart of java.time.Instant, has also the methods of org.joda.time.Instant used by the Java project.
 **************************************************************************************************************/
export class Instant {

	constructor(epochMillis = Date.now()) { this.epochMillis = epochMillis; }

	static now() { return new Instant(); }
	static ofEpochMilli(epochMillis) { return new Instant(Math.trunc(epochMillis)); }

	getMillis() { return this.epochMillis; }
	toEpochMilli() { return this.epochMillis; }

	/** The unit is optional, default is milliseconds. */
	minus(amount, unit = ChronoUnit.MILLIS) { return new Instant(this.epochMillis - amount * unit.millis); }
	plus(amount, unit = ChronoUnit.MILLIS) { return new Instant(this.epochMillis + amount * unit.millis); }

	atZone(zone) { return new ZonedDateTime(this.epochMillis, zone); }
	toString() { return new Date(this.epochMillis).toISOString(); }
}

/**************************************************************************************************************
 * Counterpart of java.time.ZonedDateTime.
 **************************************************************************************************************/
export class ZonedDateTime {

	constructor(epochMillis, zone) {
		this.epochMillis = epochMillis;
		this.zone = zone;
		// date whose UTC values are the ones of the local time
		this.local = new Date(epochMillis + zone.getOffset(epochMillis));
	}

	static now(zone = ZoneId.systemDefault()) { return new ZonedDateTime(Date.now(), zone); }

	getYear() { return this.local.getUTCFullYear(); }
	getMonthValue() { return this.local.getUTCMonth() + 1; }
	getDayOfMonth() { return this.local.getUTCDate(); }
	getHour() { return this.local.getUTCHours(); }
	getMinute() { return this.local.getUTCMinutes(); }
	getSecond() { return this.local.getUTCSeconds(); }
	getNano() { return this.local.getUTCMilliseconds() * 1000000; }
	getZone() { return this.zone; }
	toInstant() { return new Instant(this.epochMillis); }
	toEpochMilli() { return this.epochMillis; }
	format(formatter) { return formatter.format(this); }
	toString() { return DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSXXX").format(this); }
}

/**************************************************************************************************************
 * Counterpart of java.time.LocalDate, a date without time.
 **************************************************************************************************************/
export class LocalDate {

	constructor(year, month, day) {
		this.year = year;
		this.month = month;
		this.day = day;
	}

	static now() {
		const now = new Date();
		return new LocalDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
	}

	static parse(text, formatter = DateTimeFormatter.ofPattern("yyyy-MM-dd")) {
		const date = new Date(formatter.parseLocalMillis(text));
		return new LocalDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
	}

	getYear() { return this.year; }
	getMonthValue() { return this.month; }
	getDayOfMonth() { return this.day; }
	format(formatter) { return formatter.format(this); }
	toString() { return this.format( DateTimeFormatter.ofPattern("yyyy-MM-dd") ); }
}

/**************************************************************************************************************
 * Counterpart of java.util.Date.
 **************************************************************************************************************/
export class JavaDate {

	constructor(epochMillis = Date.now()) { this.epochMillis = epochMillis; }
	getTime() { return this.epochMillis; }
	toInstant() { return new Instant(this.epochMillis); }
	compareTo(other) { return Math.sign(this.epochMillis - other.epochMillis); }
	equals(other) { return other instanceof JavaDate && other.epochMillis === this.epochMillis; }
	hashCode() { return Number(BigInt.asIntN(32, BigInt(this.epochMillis) ^ (BigInt.asUintN(64, BigInt(this.epochMillis)) >> 32n))); }
	toString() { return new SimpleDateFormat("EEE MMM dd HH:mm:ss z yyyy").format(this); }
}

/** Counterpart of java.sql.Timestamp. */
export class Timestamp extends JavaDate {
	toString() {
		return new SimpleDateFormat("yyyy-MM-dd HH:mm:ss.SSS").format(this).replace(/(\.\d+?)0+$/, "$1");
	}
}

//#############################################################################################################
// Calendar
//#############################################################################################################

/**************************************************************************************************************
 * Counterpart of java.util.Calendar.
 *
 * Works like the original: set() only remembers the value, the time is calculated when it is needed the next
 * time. Values that are out of range are allowed, the day 0 is the last day of the previous month.
 **************************************************************************************************************/
export class Calendar {

	static YEAR = 1;
	static MONTH = 2;
	static DAY_OF_MONTH = 5;
	static DATE = 5;
	static DAY_OF_YEAR = 6;
	static DAY_OF_WEEK = 7;
	static HOUR_OF_DAY = 11;
	static MINUTE = 12;
	static SECOND = 13;
	static MILLISECOND = 14;

	epochMillis = 0;
	fields = {};
	isTimeOutdated = false;
	// true if the day of the year has been set after month and day of month
	isDayOfYearSet = false;

	constructor(zone = ZoneId.systemDefault()) {
		this.zone = zone;
		this.setTimeInMillis(Date.now());
	}

	static getInstance(timeZone) { return new Calendar(timeZone?.toZoneId()); }

	setTimeZone(timeZone) { this.zone = timeZone.toZoneId(); this.setTimeInMillis(this.epochMillis); }
	getTime() { return new JavaDate(this.getTimeInMillis()); }
	setTime(date) { this.setTimeInMillis(date.getTime()); }

	getTimeInMillis() {
		this.complete();
		return this.epochMillis;
	}

	setTimeInMillis(epochMillis) {
		this.epochMillis = epochMillis;
		this.isTimeOutdated = false;
		this.isDayOfYearSet = false;

		const local = new Date(epochMillis + this.zone.getOffset(epochMillis));
		this.fields = {
			  [Calendar.YEAR]: local.getUTCFullYear()
			, [Calendar.MONTH]: local.getUTCMonth()
			, [Calendar.DAY_OF_MONTH]: local.getUTCDate()
			, [Calendar.DAY_OF_YEAR]: Math.floor((local.getTime() - toUTCMillis(local.getUTCFullYear(), 0, 1)) / MILLIS_DAY) + 1
			, [Calendar.DAY_OF_WEEK]: local.getUTCDay() + 1
			, [Calendar.HOUR_OF_DAY]: local.getUTCHours()
			, [Calendar.MINUTE]: local.getUTCMinutes()
			, [Calendar.SECOND]: local.getUTCSeconds()
			, [Calendar.MILLISECOND]: local.getUTCMilliseconds()
		};
	}

	get(field) {
		this.complete();
		return this.fields[field];
	}

	set(field, value) {
		this.fields[field] = value;
		this.isTimeOutdated = true;
		if(field === Calendar.DAY_OF_YEAR) { this.isDayOfYearSet = true; }
		if(field === Calendar.MONTH || field === Calendar.DAY_OF_MONTH) { this.isDayOfYearSet = false; }
	}

	/** Calculates the time out of the fields that have been set. */
	complete() {
		if(!this.isTimeOutdated) { return; }
		const f = this.fields;
		const month = this.isDayOfYearSet ? 0 : f[Calendar.MONTH];
		const day = this.isDayOfYearSet ? f[Calendar.DAY_OF_YEAR] : f[Calendar.DAY_OF_MONTH];
		const localMillis = toUTCMillis(f[Calendar.YEAR], month, day
				, f[Calendar.HOUR_OF_DAY], f[Calendar.MINUTE], f[Calendar.SECOND], f[Calendar.MILLISECOND]);
		this.setTimeInMillis( this.zone.toEpochMillis(localMillis) );
	}

	/******************************************************************************************************
	 * Adds an amount to the field:
	 *   - year and month: the day is limited to the last day of the month (31. January + 1 month = 28. February)
	 *   - days: keep the time on the clock when daylight saving starts or ends
	 *   - hours and smaller: add the exact time
	 ******************************************************************************************************/
	add(field, amount) {

		if(amount === 0) { return; }
		this.complete();
		amount = Math.trunc(amount);

		switch(field) {

			case Calendar.YEAR:
			case Calendar.MONTH: {
				const months = this.fields[Calendar.MONTH] + ((field === Calendar.MONTH) ? amount : 0);
				const year = this.fields[Calendar.YEAR] + ((field === Calendar.YEAR) ? amount : 0) + Math.floor(months / 12);
				const month = floorMod(months, 12);
				this.set(Calendar.YEAR, year);
				this.set(Calendar.MONTH, month);
				this.set(Calendar.DAY_OF_MONTH, Math.min(this.fields[Calendar.DAY_OF_MONTH], daysOfMonth(year, month)));
				this.complete();
			}
			break;

			case Calendar.DAY_OF_MONTH:
			case Calendar.DAY_OF_YEAR:
			case Calendar.DAY_OF_WEEK: {
				const offsetBefore = this.zone.getOffset(this.epochMillis);
				const withoutChange = this.epochMillis + amount * MILLIS_DAY;
				const localDay = Math.floor((withoutChange + offsetBefore) / MILLIS_DAY);
				let result = withoutChange;

				const difference = offsetBefore - this.zone.getOffset(withoutChange);
				if(difference !== 0) {
					result = withoutChange + difference;
					// the time does not exist on this day
					if(Math.floor((result + this.zone.getOffset(result)) / MILLIS_DAY) !== localDay) { result = withoutChange; }
				}
				this.setTimeInMillis(result);
			}
			break;

			case Calendar.HOUR_OF_DAY:	this.setTimeInMillis(this.epochMillis + amount * MILLIS_HOUR); break;
			case Calendar.MINUTE:		this.setTimeInMillis(this.epochMillis + amount * MILLIS_MINUTE); break;
			case Calendar.SECOND:		this.setTimeInMillis(this.epochMillis + amount * MILLIS_SECOND); break;
			case Calendar.MILLISECOND:	this.setTimeInMillis(this.epochMillis + amount); break;
			default: throw new IllegalArgumentException();
		}
	}
}

//#############################################################################################################
// Formatting
//#############################################################################################################

/**************************************************************************************************************
 * Splits a date pattern into its parts: { letter, count } or { text }.
 **************************************************************************************************************/
function parsePattern(pattern, validLetters, createError) {

	const parts = [];
	const addText = text => {
		const last = parts[parts.length - 1];
		if(last?.text !== undefined) { last.text += text; }
		else { parts.push({ text: text }); }
	};

	for(let i = 0; i < pattern.length; i++) {

		const char = pattern.charAt(i);

		if(char === "'") {
			if(pattern.charAt(i + 1) === "'") { addText("'"); i++; continue; }
			let text = "";
			let isClosed = false;
			for(i++; i < pattern.length; i++) {
				if(pattern.charAt(i) === "'") {
					if(pattern.charAt(i + 1) === "'") { i++; }
					else { isClosed = true; break; }
				}
				text += pattern.charAt(i);
			}
			if(!isClosed) { throw createError("quote", pattern); }
			addText(text);
			continue;
		}

		if(/[a-zA-Z]/.test(char)) {
			if(!validLetters.includes(char)) { throw createError("letter", char); }
			let count = 1;
			while(pattern.charAt(i + 1) === char) { count++; i++; }
			parts.push({ letter: char, count: count });
			continue;
		}

		addText(char);
	}
	return parts;
}

/** Text for a value of the pattern that is the same for DateTimeFormatter and SimpleDateFormat. */
function formatName(names, index, isLong) { return isLong ? names[index] : names[index].substring(0, 3); }

function formatZoneName(zone, epochMillis, isLong) {
	if(zone instanceof ZoneOffset) { return zone.getId(); }
	try {
		const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone.getId(), timeZoneName: isLong ? "long" : "short" })
							.formatToParts(new Date(epochMillis));
		return parts.find(part => part.type === "timeZoneName").value;
	}catch(e) {
		return zone.getId();
	}
}

/**************************************************************************************************************
 * Counterpart of java.time.format.DateTimeFormatter.
 **************************************************************************************************************/
export class DateTimeFormatter {

	static cache = new Map();

	constructor(parts, zone = null) {
		this.parts = parts;
		this.zone = zone;
	}

	static ofPattern(pattern) {

		let parts = DateTimeFormatter.cache.get(pattern);
		if(parts === undefined) {

			const reserved = /[{}#]/.exec(pattern.replace(/'[^']*'/g, ""));
			if(reserved != null) { throw new IllegalArgumentException("Pattern includes reserved character: '"+reserved[0]+"'"); }

			parts = parsePattern(pattern, "GuyYMLdDQqEecaBhHkKmsSnNAVzOXxZwW", (type, detail) => new IllegalArgumentException(
				(type === "quote") ? "Pattern ends with an incomplete string literal: "+detail : "Unknown pattern letter: "+detail));

			for(const part of parts) { DateTimeFormatter.checkLength(part); }

			if(DateTimeFormatter.cache.size > 200) { DateTimeFormatter.cache.clear(); }
			DateTimeFormatter.cache.set(pattern, parts);
		}
		return new DateTimeFormatter(parts);
	}

	static checkLength(part) {
		if(part.letter === undefined) {
			// sections in brackets are optional, everything needed for them is always available when formatting
			part.text = part.text.replace(/[[\]]/g, "");
			return;
		}
		const max = { d: 2, h: 2, H: 2, k: 2, K: 2, m: 2, s: 2, a: 1, D: 3, w: 2, W: 1, G: 5, M: 5, L: 5, E: 5, e: 5, c: 5, Q: 5, q: 5
						, S: 9, z: 4, O: 4, X: 5, x: 5, Z: 5, V: 2, B: 5 }[part.letter] ?? 19;
		if(part.count > max) { throw new IllegalArgumentException("Too many pattern letters: "+part.letter); }
	}

	withZone(zone) { return new DateTimeFormatter(this.parts, zone); }

	/******************************************************************************************************
	 * Formats an Instant, ZonedDateTime, LocalDate, JavaDate or Timestamp.
	 ******************************************************************************************************/
	format(temporal) {

		let epochMillis;
		let zone;
		let localMillis;

		if(temporal instanceof LocalDate) {
			zone = this.zone;
			localMillis = toUTCMillis(temporal.year, temporal.month - 1, temporal.day);
			epochMillis = localMillis;
			const unsupported = this.parts.find(part => part.letter !== undefined && !"GuyYMLdDQqEecwW".includes(part.letter));
			if(unsupported !== undefined) { throw new DateTimeException("Unsupported field: "+unsupported.letter); }
		}else {
			epochMillis = (typeof temporal === "number") ? temporal
							: ((typeof temporal.toEpochMilli === "function") ? temporal.toEpochMilli() : temporal.getTime());
			zone = this.zone ?? temporal.zone;
			if(zone == null) { throw new DateTimeException("Unable to extract the date without a time zone"); }
			localMillis = epochMillis + zone.getOffset(epochMillis);
		}

		const local = new Date(localMillis);
		return this.parts.map(part => (part.text !== undefined) ? part.text : this.formatPart(part, local, epochMillis, zone)).join("");
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	formatPart({ letter, count }, local, epochMillis, zone) {

		const pad = value => {
			const text = String(Math.abs(value)).padStart(count, "0");
			if(count === 2 && "dhHkKms".includes(letter) && text.length > 2) { throw new DateTimeException("Value too long: "+value); }
			return (value < 0) ? "-"+text : text;
		};
		const padYear = year => {
			if(count === 2) { return String(floorMod(year, 100)).padStart(2, "0"); }
			const text = pad(year);
			return (count >= 4 && year >= 0 && String(year).length > count) ? "+"+text : text;
		};
		const name = (names, index, number) => {
			if(count <= 2) { return pad(number); }
			if(count === 5) { return names[index].charAt(0); }
			return formatName(names, index, count === 4);
		};

		const year = local.getUTCFullYear();
		const hour = local.getUTCHours();
		const weekday = local.getUTCDay();
		const nanos = local.getUTCMilliseconds() * 1000000;

		switch(letter) {
			case "G": return (count === 4) ? ((year > 0) ? "Anno Domini" : "Before Christ") : ((count === 5) ? ((year > 0) ? "A" : "B") : ((year > 0) ? "AD" : "BC"));
			case "u": return padYear(year);
			case "y": return padYear((year > 0) ? year : 1 - year);
			case "Y": return padYear(WeekDefinition.getDefault().resolve(local.getTime()).year);
			case "w": return pad(WeekDefinition.getDefault().resolve(local.getTime()).week);
			case "W": {
				const definition = WeekDefinition.getDefault();
				const firstOfMonth = new Date(toUTCMillis(year, local.getUTCMonth(), 1)).getUTCDay();
				const daysIntoWeek = floorMod(firstOfMonth - definition.firstDay, 7);
				const hasFirstWeek = (7 - daysIntoWeek) >= definition.minimalDays;
				return pad(Math.floor((local.getUTCDate() - 1 + daysIntoWeek) / 7) + (hasFirstWeek ? 1 : 0));
			}
			case "M": case "L": return name(MONTHS, local.getUTCMonth(), local.getUTCMonth() + 1);
			case "d": return pad(local.getUTCDate());
			case "D": return pad(Math.floor((local.getTime() - toUTCMillis(year, 0, 1)) / MILLIS_DAY) + 1);
			case "Q": case "q": {
				const quarter = Math.floor(local.getUTCMonth() / 3) + 1;
				if(count <= 2) { return pad(quarter); }
				if(count === 3) { return "Q"+quarter; }
				return (count === 5) ? ""+quarter : ["1st", "2nd", "3rd", "4th"][quarter - 1]+" quarter";
			}
			case "E": return (count === 5) ? WEEKDAYS[weekday].charAt(0) : formatName(WEEKDAYS, weekday, count === 4);
			case "e": case "c": return name(WEEKDAYS, weekday, floorMod(weekday - WeekDefinition.getDefault().firstDay, 7) + 1);
			case "a": return (hour < 12) ? "AM" : "PM";
			case "B": return (hour < 6) ? "at night" : ((hour < 12) ? "in the morning" : ((hour < 18) ? "in the afternoon" : ((hour < 21) ? "in the evening" : "at night")));
			case "h": return pad(hour % 12 || 12);
			case "H": return pad(hour);
			case "k": return pad(hour || 24);
			case "K": return pad(hour % 12);
			case "m": return pad(local.getUTCMinutes());
			case "s": return pad(local.getUTCSeconds());
			case "S": return String(nanos).padStart(9, "0").substring(0, count);
			case "n": return pad(nanos);
			case "A": return pad(floorMod(local.getTime(), MILLIS_DAY));
			case "N": return pad(floorMod(local.getTime(), MILLIS_DAY) * 1000000);
			case "V": return zone.getId();
			case "z": return formatZoneName(zone, epochMillis, count === 4);
			default: break;
		}

		const offset = zone.getOffset(epochMillis);
		switch(letter) {
			case "O": return "GMT"+((offset === 0) ? "" : ((count === 4) ? formatOffset(offset, true) : formatOffset(offset, true).replace(/^([+-])0/, "$1").replace(/:00$/, "")));
			case "Z": return (count === 5) ? formatOffset(offset, true, "Z") : ((count === 4) ? "GMT"+((offset === 0) ? "" : formatOffset(offset, true)) : formatOffset(offset, false));
			case "X": case "x": {
				const zero = (letter === "X") ? "Z" : null;
				if(count === 1) { return formatOffset(offset, false, zero).replace(/^([+-]\d{2})00$/, "$1"); }
				return formatOffset(offset, count === 3 || count === 5, zero);
			}
			default: throw new IllegalArgumentException("Unknown pattern letter: "+letter);
		}
	}

	/** Reads a text that has exactly the format of the pattern. */
	parseLocalMillis(text) {
		const reader = new DatePatternReader(this.parts, true);
		const result = reader.read(text);
		if(result.values == null || result.end !== text.length) {
			throw new DateTimeParseException("Text '"+text+"' could not be parsed at index "+result.end);
		}
		const { M: month = 1, d: day = 1 } = result.values;
		const year = result.values.u ?? result.values.y ?? 1970;
		if(month < 1 || month > 12 || day < 1 || day > daysOfMonth(year, month - 1)) {
			throw new DateTimeParseException("Text '"+text+"' could not be parsed: Invalid date");
		}
		return reader.toLocalMillis(result.values);
	}
}

/**************************************************************************************************************
 * Reads the values of a date pattern out of a text.
 **************************************************************************************************************/
class DatePatternReader {

	constructor(parts, isStrict) {
		this.parts = parts;
		this.isStrict = isStrict;
	}

	/******************************************************************************************************
	 * Returns { values, end }. The values are null if the text could not be read, "end" is then the
	 * position of the error.
	 ******************************************************************************************************/
	read(text) {

		const values = {};
		let pos = 0;

		for(let i = 0; i < this.parts.length; i++) {
			const part = this.parts[i];

			//---------------------------------
			// Fixed Text
			if(part.text !== undefined) {
				if(!text.startsWith(part.text, pos)) {
					let same = 0;
					while(same < part.text.length && text.charAt(pos + same) === part.text.charAt(same)) { same++; }
					return { values: null, end: pos + same };
				}
				pos += part.text.length;
				continue;
			}

			//---------------------------------
			// Values
			if(!this.isStrict) {
				while(/[ \t]/.test(text.charAt(pos))) { pos++; }
			}

			const end = this.readValue(part, this.parts[i + 1], text, pos, values);
			if(end === -1) { return { values: null, end: pos }; }
			pos = end;
		}
		return { values: values, end: pos };
	}

	/** Returns the new position, or -1 if the value could not be read. */
	readValue({ letter, count }, next, text, pos, values) {

		const rest = text.substring(pos);

		const readName = (names, target, offset) => {
			for(const isLong of [true, false]) {
				for(let index = 0; index < names.length; index++) {
					const name = formatName(names, index, isLong);
					if(rest.toLowerCase().startsWith(name.toLowerCase())) {
						values[target] = index + offset;
						return pos + name.length;
					}
				}
			}
			return -1;
		};

		switch(letter) {
			case "G": {
				const match = /^(AD|BC)/i.exec(rest);
				if(match == null) { return -1; }
				values.G = match[0].toUpperCase();
				return pos + 2;
			}
			case "a": {
				const match = /^(AM|PM)/i.exec(rest);
				if(match == null) { return -1; }
				values.a = match[0].toUpperCase();
				return pos + 2;
			}
			case "E": return readName(WEEKDAYS, "E", 0);
			case "M": case "L":
				if(count >= 3) { return readName(MONTHS, "M", 1); }
				letter = "M";
			break;
			case "z": case "Z": case "X": case "x": case "O": case "V": {
				const match = /^(Z(?![a-zA-Z])|(?:GMT|UTC|UT)?[+-]\d{1,2}(?::?\d{2})?|[A-Za-z]+(?:\/[A-Za-z_/]+)?)/.exec(rest);
				if(match == null) { return -1; }
				try {
					values.zone = ZoneId.of(match[0]);
				}catch(e) {
					return -1;
				}
				return pos + match[0].length;
			}
			default: break;
		}

		//---------------------------------
		// Numbers: if the next part is a number as well, then use only as many digits as there are letters
		const isNextNumber = next?.letter !== undefined && !"GaEzZXxOV".includes(next.letter) && !("ML".includes(next.letter) && next.count >= 3);
		let expression = isNextNumber ? "^\\d{1,"+count+"}" : "^-?\\d+";
		if(this.isStrict) {
			expression = (count === 1) ? "^\\d+" : ((letter === "y" || letter === "u") && count === 4 ? (isNextNumber ? "^\\d{4}" : "^\\d{4,19}") : "^\\d{"+count+"}");
		}
		const match = (new RegExp(expression)).exec(rest);
		if(match == null) { return -1; }

		let value = parseInt(match[0], 10);

		// years with two digits are within 80 years before and 20 years after today
		if((letter === "y" || letter === "Y") && count <= 2 && match[0].length === 2 && !match[0].startsWith("-")) {
			if(this.isStrict) {
				value += 2000;
			}else {
				const firstYear = new Date().getFullYear() - 80;
				value += Math.floor(firstYear / 100) * 100;
				if(value < firstYear) { value += 100; }
			}
		}
		if(this.isStrict && letter === "S") { value = Math.trunc(Number("0."+match[0]) * 1000); }

		values[letter] = value;
		return pos + match[0].length;
	}

	/** Values that are out of range are allowed: the 32. of January is the 1. of February. */
	toLocalMillis(values) {

		let year = values.u !== undefined && this.isStrict ? values.u : (values.y ?? 1970);
		if(values.G === "BC") { year = 1 - year; }

		let hour = values.H ?? 0;
		if(values.k !== undefined) { hour = (values.k === 24) ? 0 : values.k; }
		if(values.h !== undefined || values.K !== undefined) {
			hour = ((values.h !== undefined) ? ((values.h === 12) ? 0 : values.h) : values.K) + ((values.a === "PM") ? 12 : 0);
		}

		let millis;
		if(values.D !== undefined && values.d === undefined) {
			millis = toUTCMillis(year, 0, values.D);
		}else {
			millis = toUTCMillis(year, (values.M ?? 1) - 1, values.d ?? 1);
		}

		//---------------------------------
		// A week based year("YYYY") replaces month and day, like in Java
		if(values.Y !== undefined && (values.y === undefined || values.Y > values.y)) {
			const definition = WeekDefinition.getDefault();
			const weekday = (values.E !== undefined) ? floorMod(values.E - definition.firstDay, 7) : 0;
			millis = definition.startOfYear(values.Y) + (((values.w ?? 1) - 1) * 7 + weekday) * MILLIS_DAY;
		}else if(values.w !== undefined && values.d === undefined) {
			const definition = WeekDefinition.getDefault();
			const weekday = (values.E !== undefined) ? floorMod(values.E - definition.firstDay, 7) : 0;
			millis = definition.startOfYear(year) + ((values.w - 1) * 7 + weekday) * MILLIS_DAY;
		}

		return millis + hour * MILLIS_HOUR + (values.m ?? 0) * MILLIS_MINUTE + (values.s ?? 0) * MILLIS_SECOND + (values.S ?? 0);
	}
}

/**************************************************************************************************************
 * Counterpart of java.text.SimpleDateFormat.
 **************************************************************************************************************/
export class SimpleDateFormat {

	zone = ZoneId.systemDefault();

	constructor(pattern) {
		if(pattern == null) { throw new IllegalArgumentException("The date format cannot be null."); }
		this.pattern = pattern;
		this.parts = parsePattern(pattern, "GyYMLwWDdFEuaHkKhmsSzZX", (type, detail) => new IllegalArgumentException(
			(type === "quote") ? "Unterminated quote" : "Illegal pattern character '"+detail+"'"));
	}

	setTimeZone(timeZone) { this.zone = timeZone.toZoneId(); }

	/******************************************************************************************************
	 * Reads the date at the beginning of the text, anything after it is ignored.
	 ******************************************************************************************************/
	parse(text) {
		const reader = new DatePatternReader(this.parts, false);
		const result = reader.read(text);
		if(result.values == null) {
			throw new ParseException('Unparseable date: "'+text+'"', result.end);
		}
		const localMillis = reader.toLocalMillis(result.values);
		return new JavaDate( (result.values.zone ?? this.zone).toEpochMillis(localMillis) );
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	format(date) {

		const epochMillis = date.getTime();
		const local = new Date(epochMillis + this.zone.getOffset(epochMillis));
		const formatter = new DateTimeFormatter([], this.zone);

		return this.parts.map(part => {
			if(part.text !== undefined) { return part.text; }
			const { letter, count } = part;
			switch(letter) {
				// these letters have another meaning in DateTimeFormatter
				case "S": return String(local.getUTCMilliseconds()).padStart(count, "0");
				case "u": return String(local.getUTCDay() || 7).padStart(count, "0");
				case "F": return String(Math.floor((local.getUTCDate() - 1) / 7) + 1).padStart(count, "0");
				case "y": case "Y": {
					const year = (letter === "Y") ? WeekDefinition.getDefault().resolve(local.getTime()).year : local.getUTCFullYear();
					const shown = (year > 0) ? year : 1 - year;
					return (count === 2) ? String(shown % 100).padStart(2, "0") : String(shown).padStart(count, "0");
				}
				case "M": case "L":
					if(count >= 3) { return formatName(MONTHS, local.getUTCMonth(), count > 3); }
					return String(local.getUTCMonth() + 1).padStart(count, "0");
				case "E": return formatName(WEEKDAYS, local.getUTCDay(), count > 3);
				case "Z": return formatOffset(this.zone.getOffset(epochMillis), false);
				case "X": return formatter.formatPart({ letter: "X", count: Math.min(count, 3) }, local, epochMillis, this.zone);
				case "z": return formatZoneName(this.zone, epochMillis, count > 3);
				default: return formatter.formatPart({ letter: letter, count: Math.max(count, 1) }, local, epochMillis, this.zone);
			}
		}).join("");
	}
}
