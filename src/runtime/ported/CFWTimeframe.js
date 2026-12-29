import { CFW } from "../cfw/CFW.js";
import { JsonNull, JsonObject } from "../gson/Gson.js";
import { Integer } from "../java/JavaNumbers.js";
import { JavaRegex } from "../java/JavaRegex.js";
import { Strings, System } from "../java/JavaUtils.js";
import { XRTimeUnit } from "./XRTimeUnit.js";

/**************************************************************************************************************
 * Port of the Java class CFWTimeframe of the Core Framework.
 *
 * @license MIT-License
 **************************************************************************************************************/
export class CFWTimeframe {

	static MEMBER_LATEST = "latest";
	static MEMBER_EARLIEST = "earliest";
	static MEMBER_OFFSET = "offset";

	// this is a values representing something from Javascript >> new Date().getTimezoneOffset()
	static MEMBER_CLIENT_TIMEZONE_OFFSET = "clientTimezoneOffset";


	timeframeData = null;

	/** false as long as the time zone is only the default, which is UTC like in Java. Not part of the Java class. */
	isClientTimezoneDefined = false;

	/***************************************************************************************
	 *
	 ***************************************************************************************/
	constructor(jsonString = null) {

		this.setToDefaults();

		if(Strings.isNullOrEmpty(jsonString)) {
			return;
		}

		const element = CFW.JSON.stringToJsonElement(jsonString);
		if(!element.isJsonNull() && element.isJsonObject()) {
			const object = element.getAsJsonObject();

			if(object.keySet().isEmpty()) {
				return;
			}

			if(object.has(CFWTimeframe.MEMBER_OFFSET)) {
				this.timeframeData.add(CFWTimeframe.MEMBER_OFFSET, object.get(CFWTimeframe.MEMBER_OFFSET));
			}else {
				this.timeframeData.remove(CFWTimeframe.MEMBER_OFFSET);
			}

			if(object.has(CFWTimeframe.MEMBER_EARLIEST)) {
				this.timeframeData.add(CFWTimeframe.MEMBER_EARLIEST, object.get(CFWTimeframe.MEMBER_EARLIEST));
			}

			if(object.has(CFWTimeframe.MEMBER_LATEST)) {
				this.timeframeData.add(CFWTimeframe.MEMBER_LATEST, object.get(CFWTimeframe.MEMBER_LATEST));
			}

			if(object.has(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET)) {
				this.timeframeData.add(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET, object.get(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET));
				this.isClientTimezoneDefined = true;
			}

		}
	}

	/***************************************************************************************
	 * Returns an object like { offset: "2-h" } or { earliest: 1000, latest: 5000 }, which is
	 * a copy that can be changed. Not part of the Java class.
	 * @param timeframe a CFWTimeframe, an object with settings, or null
	 ***************************************************************************************/
	static toSettings(timeframe) {

		if(!(timeframe instanceof CFWTimeframe)) { return { ...timeframe }; }

		const settings = {};
		if(timeframe.isOffsetDefined()) {
			settings.offset = timeframe.getOffsetString();
		}else {
			for(const member of [CFWTimeframe.MEMBER_EARLIEST, CFWTimeframe.MEMBER_LATEST]) {
				const time = timeframe.timeframeData.get(member);
				if(time != null && !time.isJsonNull()) { settings[member] = time.getAsLong(); }
			}
		}

		if(timeframe.isClientTimezoneDefined) { settings.clientTimezoneOffset = timeframe.getClientTimezoneOffset(); }
		return settings;
	}

	/***************************************************************************************
	 *
	 ***************************************************************************************/
	setToDefaults() {

		this.timeframeData = new JsonObject();
		this.setOffset(30, XRTimeUnit.m);
		this.timeframeData.add(CFWTimeframe.MEMBER_EARLIEST, JsonNull.INSTANCE);
		this.timeframeData.add(CFWTimeframe.MEMBER_LATEST, JsonNull.INSTANCE);
		this.timeframeData.addProperty(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET, 0);

	}

	/***************************************************************************************
	 * This will reset earliest and latest time set previously.
	 ***************************************************************************************/
	setOffset(amount, unit) {

		const offset = amount + "-" + unit.toString();
		this.timeframeData.addProperty(CFWTimeframe.MEMBER_OFFSET, offset);
		this.timeframeData.add(CFWTimeframe.MEMBER_EARLIEST, JsonNull.INSTANCE);
		this.timeframeData.add(CFWTimeframe.MEMBER_LATEST, JsonNull.INSTANCE);

		return this;
	}

	/***************************************************************************************
	 * Set the earliest time of the timeframe as epoch millis.
	 ***************************************************************************************/
	setEarliest(earliest) {
		const earliestMillis = (typeof earliest === "number") ? earliest : earliest.getTime();

		this.timeframeData.add(CFWTimeframe.MEMBER_OFFSET, JsonNull.INSTANCE);
		this.timeframeData.addProperty(CFWTimeframe.MEMBER_EARLIEST, earliestMillis);
		return this;
	}

	/***************************************************************************************
	 * Returns true if a timeframe is set, either offset or earliest latest
	 ***************************************************************************************/
	isSetAny() {
		return this.isOffsetDefined() || this.isSetTime();
	}

	/***************************************************************************************
	 * Returns true if offset is set
	 ***************************************************************************************/
	isOffsetDefined() {
		const offsetString = this.timeframeData.get(CFWTimeframe.MEMBER_OFFSET);
		if( offsetString != null
		&& !offsetString.isJsonNull()
		&&  offsetString.isJsonPrimitive() ) {
			return true;
		}

		return false;

	}

	/***************************************************************************************
	 * Returns the offset string, or null if not defined.
	 ***************************************************************************************/
	getOffsetString() {

		if( this.isOffsetDefined() ) {
			return this.timeframeData.get(CFWTimeframe.MEMBER_OFFSET).getAsString();
		}

		return null;

	}
	/***************************************************************************************
	 * Returns true if custom time is set
	 ***************************************************************************************/
	isSetTime() {
		return (
					this.timeframeData.get(CFWTimeframe.MEMBER_EARLIEST) != null
				&&  this.timeframeData.get(CFWTimeframe.MEMBER_LATEST) != null
				);
	}
	/***************************************************************************************
	 * Returns the earliest time of the timeframe as epoch millis.
	 ***************************************************************************************/
	getEarliest() {

		const offsetString = this.timeframeData.get(CFWTimeframe.MEMBER_OFFSET);
		if( this.isOffsetDefined() ) {
			const splitted = JavaRegex.split(offsetString.getAsString().trim(), "-");

			const offsetCount = -1 * Integer.parseInt(splitted[0]);
			const unit = splitted[1];

			if(XRTimeUnit.has(unit)) {
				return XRTimeUnit.valueOf(unit).offset(System.currentTimeMillis(), offsetCount);
			}else {
				CFW.Messages.addWarningMessage("Unrecognized timeframe preset '"+offsetString.getAsString()+"', use last 30 minutes.");
				return XRTimeUnit.m.offset(System.currentTimeMillis(), -30);
			}

		}else if( this.timeframeData.get(CFWTimeframe.MEMBER_EARLIEST) != null) {
			return this.timeframeData.get(CFWTimeframe.MEMBER_EARLIEST).getAsLong();
		}else {
			CFW.Messages.addWarningMessage("Unrecognized timeframe settings, use last 30 minutes.");
			return CFW.Time.getCurrentTimestampWithOffset(0, 0, 0, 0, -30).getTime();
		}

	}

	/***************************************************************************************
	 * Set the earliest time of the timeframe as epoch millis.
	 ***************************************************************************************/
	setLatest(latest) {
		const latestMillis = (typeof latest === "number") ? latest : latest.getTime();

		this.timeframeData.add(CFWTimeframe.MEMBER_OFFSET, JsonNull.INSTANCE);
		this.timeframeData.addProperty(CFWTimeframe.MEMBER_LATEST, latestMillis);
		return this;
	}

	/***************************************************************************************
	 * Returns the latest time of the timeframe as epoch millis.
	 ***************************************************************************************/
	getLatest() {

		if( this.isOffsetDefined() ) {

			return System.currentTimeMillis();

		}else if( this.timeframeData.get(CFWTimeframe.MEMBER_LATEST) != null) {
			return this.timeframeData.get(CFWTimeframe.MEMBER_LATEST).getAsLong();
		}else {
			CFW.Messages.addWarningMessage("Unrecognized latest timeframe settings, use last 30 minutes.");
			return System.currentTimeMillis();
		}

	}


	/***************************************************************************************
	 * Returns the timezone offset of the client in minutes.
	 ***************************************************************************************/
	getClientTimezoneOffset() {

		const timezoneOffset = this.timeframeData.get(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET);
		if( this.timeframeData.get(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET) != null) {
			return this.timeframeData.get(CFWTimeframe.MEMBER_CLIENT_TIMEZONE_OFFSET).getAsInt();
		}else {
			return 0;
		}

	}

	/***************************************************************************************
	 * Convert to JSON String
	 ***************************************************************************************/
	toString() {
		return this.timeframeData.toString();
	}

	/***************************************************************************************
	 *
	 ***************************************************************************************/
	getAsJsonObject() {
		return this.timeframeData.deepCopy();
	}

}
