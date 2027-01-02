/**************************************************************************************************************
 * Contains the various formatter methods, see cfw_format.js in the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors } from "./CFWColors.js";
import { $ } from "./Libraries.js";
import { Overlays } from "./Overlays.js";
import { RenderUtils } from "./RenderUtils.js";

const pad = number => String(number).padStart(2, "0");

export class CFWFormat {

	/**************************************************************************************
	 * Create a timestamp string like "2025-08-06 23:00:00", in the time zone of the browser.
	 * @param epoch unix epoch milliseconds since 01.01.1970
	 *************************************************************************************/
	static epochToTimestamp(epoch) {
		if(RenderUtils.isNullOrEmpty(epoch) || Number.isNaN(Number(epoch))) { return ""; }
		const date = new Date(Number(epoch));
		if(Number.isNaN(date.getTime())) { return ""; }

		return String(date.getFullYear()).padStart(4, "0")+"-"+pad(date.getMonth() + 1)+"-"+pad(date.getDate())
				+" "+pad(date.getHours())+":"+pad(date.getMinutes())+":"+pad(date.getSeconds());
	}

	/**************************************************************************************
	 * Create a duration string in the format # d ##h ##m ##.#s
	 * @param timeValue amount of time
	 * @param timeUnit unit of time, one of: ns | us | ms | s | m | h (Default: ms)
	 *************************************************************************************/
	static timeToDuration(timeValue, timeUnit) {
		if(RenderUtils.isNullOrEmpty(timeValue) || Number.isNaN(Number(timeValue))) { return ""; }

		const factor = { ns: 1 / 1000000, us: 1 / 1000, s: 1000, m: 60000, h: 3600000 }[timeUnit] ?? 1;
		const millis = Number(timeValue) * factor;
		const absolute = Math.abs(millis);

		const seconds = pad(Math.floor((absolute / 1000) % 60))+"."+Math.floor((absolute % 1000) / 100)+"s";
		const minutes = Math.floor((absolute / 60000) % 60);
		const hours = Math.floor((absolute / 3600000) % 24);
		const days = Math.floor(absolute / 86400000);

		let result = seconds;
		if(minutes > 0 || hours > 0 || days > 0) { result = pad(minutes)+"m "+result; }
		if(hours > 0 || days > 0) { result = pad(hours)+"h "+result; }
		if(days > 0) { result = days+"d "+result; }

		return (millis < 0) ? "-"+result : result;
	}

	/**************************************************************************************
	 * Create a label out of a field name: "first_name" becomes "First Name".
	 *************************************************************************************/
	static fieldNameToLabel(fieldname) {
		return String(fieldname ?? "").split(/[-_]/)
				.map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
				.join(" ");
	}

	/**************************************************************************************
	 * Adds separators to numbers, returns other values unchanged.
	 *************************************************************************************/
	static numberSeparators(value, separator = "'", eachDigit = 3) {

		if(value === null || value === undefined) { return ""; }
		if(typeof value === "boolean" || Number.isNaN(Number(value)) || String(value).trim() === "") { return value; }

		const [, sign, digits, rest] = String(value).trim().match(/^([+-]?)(\d*)(.*)$/);
		const size = (Number.isInteger(Number(eachDigit)) && Number(eachDigit) > 0) ? Number(eachDigit) : 3;

		let result = "";
		for(let end = digits.length; end > 0; end -= size) {
			result = digits.substring(Math.max(0, end - size), end) + ((result === "") ? "" : separator + result);
		}
		return sign + result + rest;
	}

	/**************************************************************************************
	 * Formats numbers as kilos, megas, gigas and terras.
	 * Formats tiny values with a placeholder for zeros like:
	 * 	- original: 0.0000001234
	 *  - formatted: 0.0{6}1234
	 *
	 * @param value the value to format
	 * @param decimals number of decimal places
	 * @param addBlank if true, adds a blank between number and the K/M/G/T
	 * @param isBytes if true, adds "B" to the resulting format
	 **************************************************************************************/
	static numbersInThousands(value, decimals = 1, addBlank = true, isBytes = false) {

		if(value === null || value === undefined || String(value).trim() === "" || Number.isNaN(Number(value))) { return value; }
		const number = Number(value);

		decimals = Number.parseInt(decimals);
		if(!(decimals >= 0 && decimals <= 15)) { decimals = 1; }

		const blank = RenderUtils.isTrue(addBlank) ? "\u00a0" : "";
		const bytes = RenderUtils.isTrue(isBytes) ? "B" : "";

		//------------------------------
		// Tiny Value
		if(number !== 0 && Math.abs(number) < 1) {
			const zeroCount = Math.max(0, -Math.floor(Math.log10(Math.abs(number))) - 1);
			const digits = 3 + decimals;

			if(zeroCount < 3) { return number.toFixed(zeroCount + digits); }

			const significant = Math.abs(number).toExponential(Math.min(digits - 1, 20)).split("e")[0].replace(".", "").replace(/0+$/, "");
			return ((number < 0) ? "-" : "")+"0.0{"+zeroCount+"}"+significant;
		}

		//------------------------------
		// Others
		const units = [[1e12, "T"], [1e9, "G"], [1e6, "M"], [1e3, "K"], [1, ""]];
		const [divisor, unit] = units.find(entry => Math.abs(number) >= entry[0]) ?? [1, ""];
		return (number / divisor).toFixed(decimals)+blank+unit+bytes;
	}

	/**************************************************************************************
	 * Creates a list out of an object or an array. All the values are added as text.
	 *
	 * @param object the object to convert
	 * @param style the list style: "bullets", "numbers" or "none"
	 * @param paddingLeft the padding of the list
	 * @param doLabelize turn the fieldname into a label
	 *************************************************************************************/
	static objectToHTMLList(object, style = "bullets", paddingLeft = "20px", doLabelize = false) {

		// a number means pixels, everything that is not a size is ignored
		const isSize = /^\d+(\.\d+)?(px|em|rem|%|ch|vw)?$/.test(String(paddingLeft).trim());
		const padding = isSize ? String(paddingLeft).trim().replace(/^[\d.]+$/, "$&px") : "20px";

		const list = $((style === "numbers") ? "<ol>" : "<ul>").css("padding-left", padding);
		if(style === "none") { list.css("list-style-type", "none"); }

		const addItem = (label, value) => {
			const item = $("<li>");
			if(label !== null) { item.append($("<strong>").text(label+":\u00a0")); }

			if(value !== null && typeof value === "object") { item.append(CFWFormat.objectToHTMLList(value, style, paddingLeft, doLabelize)); }
			else { item.append(document.createTextNode(String(value ?? "null"))); }
			list.append(item);
		};

		//--------------------------------
		// Array
		if(Array.isArray(object)) {
			for(const current of object) {
				if(current === null || typeof current !== "object") { addItem(null, current); continue; }

				// objects like { name: "a", value: "b" } are shown as "a: b"
				const keys = Object.keys(current);
				const nameKey = ["name", "key"].find(key => keys.includes(key));
				const valueKey = ["value", "label"].find(key => keys.includes(key));
				if(keys.length === 2 && nameKey !== undefined && valueKey !== undefined) { addItem(String(current[nameKey]), current[valueKey]); }
				else { addItem("Object", current); }
			}
			return list;
		}

		//--------------------------------
		// Object
		for(const [key, value] of Object.entries(object ?? {})) {
			addItem(doLabelize ? CFWFormat.fieldNameToLabel(key) : key, value);
		}
		return list;
	}

	/**************************************************************************************
	 * Takes values and converts them into a horizontal box plot.
	 * @param values object like
	 * 		{ "start": 3.4, "min": 4.5, "low": 4.8, "median": 5, "high": 5.1, "max": 5.5, "end": 7.0 }
	 * @param color a color used for the boxplot
	 * @param isEpochTime set to true to convert the values to a timestamp for the popover
	 *************************************************************************************/
	static boxplot(values, color, isEpochTime) {

		const boxplot = $("<div>").addClass("cfwq-boxplot");
		if(values === null || values === undefined) { return boxplot; }
		if(RenderUtils.isNullOrEmpty(color)) { color = "cfw-blue"; }

		//----------------------------------
		// Initialize
		let { start, min, low, high, max, end } = values;
		const median = values.median;

		low ??= min ?? 0;
		high ??= max ?? 0;
		if(low > high) { [low, high] = [high, low]; }
		min ??= low;
		max ??= high;
		start ??= min;
		end ??= max;

		//----------------------------------
		// Calculate Percentages
		const totalWidth = end - start;
		const percent = width => (totalWidth > 0) ? Math.max(0, Math.min(100, (width / totalWidth) * 100)) : 0;

		const addPart = (width, clazz, isColored = true) => {
			const part = $("<div>").addClass(clazz).css("width", width);
			if(isColored) { CFWColors.colorizeElement(part, color, "bg"); }
			boxplot.append(part);
			return part;
		};

		//----------------------------------
		// Create Boxplot
		addPart(percent(min - start)+"%", "cfwq-boxplot-offset", false);

		if(min !== low) {
			addPart("2px", "cfwq-boxplot-tick");
			addPart(percent(low - min)+"%", "cfwq-boxplot-whisker");
		}

		const box = addPart((totalWidth > 0) ? percent(high - low)+"%" : "100%", "cfwq-boxplot-box");
		if(median !== null && median !== undefined && high > low) {
			box.append($("<div>").addClass("cfwq-boxplot-median").css("width", Math.max(0, Math.min(100, (median - low) / (high - low) * 100))+"%"));
		}

		if(max !== high) {
			addPart(percent(max - high)+"%", "cfwq-boxplot-whisker");
			addPart("2px", "cfwq-boxplot-tick");
		}

		//----------------------------------
		// Popover, without values that are the same
		const details = { ...values };
		if(details.start === details.min) { delete details.start; }
		if(details.low === details.min) { delete details.low; }
		if(details.end === details.max) { delete details.end; }
		if(details.high === details.max) { delete details.high; }

		for(const [key, value] of Object.entries(details)) {
			if(RenderUtils.isNullOrEmpty(value)) { delete details[key]; }
			else if(RenderUtils.isTrue(isEpochTime)) { details[key] = CFWFormat.epochToTimestamp(value); }
		}
		Overlays.addPopover(boxplot, () => CFWFormat.objectToHTMLList(details));

		return boxplot;
	}
}
