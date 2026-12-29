import { CFWColors, CFWStyle } from "./CFWColors.js";
import { CFWFormat } from "./CFWFormat.js";
import { $, Libraries } from "./Libraries.js";
import { RenderUtils } from "./RenderUtils.js";

/**************************************************************************************************************
 * The formatters of the command formatfield and the special formats of the commands formatboxplot, formatcss,
 * formatlink and formatquery. See cfw_query_rendering.js in the Java project.
 *
 * A formatter gets the span with the value and the parameters of the format. The value can already have been
 * changed by previous formatters, for example "1234.5" >> decimals >> "1234.50" >> postfix >> "1234.50 $".
 *
 * @author Reto Scheiwiller, (c) Copyright 2021
 * @license MIT-License
 **************************************************************************************************************/
export class FieldFormatters {

	/** name of the format >> function(span, value, parameters, cell), cell: { record, rendererName, fieldname, options } */
	static formatters = {
		  align: FieldFormatters.formatAlign
		, boolean: FieldFormatters.formatBoolean
		, case: FieldFormatters.formatCase
		, css: FieldFormatters.formatCSS
		, date: (span, value, [format]) => FieldFormatters.formatTimestamp(span, value, [format ?? "yyyy-MM-DD"])
		, decimals: FieldFormatters.formatDecimals
		, duration: FieldFormatters.formatDuration
		, indicator: FieldFormatters.formatIndicator
		, link: FieldFormatters.formatLink
		, list: FieldFormatters.formatList
		, lowercase: span => span.addClass("cfwq-lowercase").removeClass("cfwq-uppercase")
		, none: FieldFormatters.formatNone
		, number: FieldFormatters.formatNumber
		, percent: FieldFormatters.formatPercent
		, postfix: (span, value, [postfix]) => span.text(span.text()+(postfix ?? ""))
		, prefix: (span, value, [prefix]) => span.text((prefix ?? "")+span.text())
		, separators: FieldFormatters.formatSeparators
		, shownulls: (span, value, [isVisible]) => FieldFormatters.formatShowNulls(span, value, isVisible ?? true)
		, special: FieldFormatters.formatSpecial
		, thousands: FieldFormatters.formatThousands
		, threshold: FieldFormatters.formatThreshold
		, timestamp: FieldFormatters.formatTimestamp
		, uppercase: span => span.addClass("cfwq-uppercase").removeClass("cfwq-lowercase")
		, whitespace: span => span.addClass("cfwq-prewrap")
		, ["ea"+"stere"+"ggs"]: FieldFormatters.formatEa_sterE_ggs
	};

	//#####################################################################################################
	// Customizers
	//#####################################################################################################

	/******************************************************************************************************
	 * Creates the function which formats the values of a field that has no format.
	 * @return function(record, value, rendererName, fieldname) that returns a jQuery object
	 ******************************************************************************************************/
	static createDefaultCustomizer() {

		return (record, value, rendererName, fieldname) => {

			const span = $("<span>").addClass("cfwq-format");

			//----------------------------------------------
			// Strings
			if(typeof value === "string") {
				const trimmed = value.trim();
				if(trimmed === "") { return span.text("\u00a0"); }
				if(trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
					return span.append(RenderUtils.createLink(trimmed).text(value));
				}
				return span.text(value);
			}

			//----------------------------------------------
			// Numbers, some fields are always a time
			if(typeof value === "number") {
				const isTime = ["time", "timestamp", "_epoch"].includes(String(fieldname).trim().toLowerCase());
				return span.text(isTime ? CFWFormat.epochToTimestamp(value) : String(value));
			}

			//----------------------------------------------
			// Booleans
			if(typeof value === "boolean") {
				return span.addClass("cfwq-badge "+(value ? "bg-cfw-green" : "bg-cfw-red")).text(String(value));
			}

			//----------------------------------------------
			// Nulls and Undefined
			if(value === null || value === undefined) {
				return span.addClass("cfwq-badge cfwq-null").text((value === null) ? "NULL" : "undefined");
			}

			//----------------------------------------------
			// Arrays and Objects
			return span.addClass("cfwq-preline").text(JSON.stringify(value).replaceAll(",", ", "));
		};
	}

	/******************************************************************************************************
	 * Creates the function which formats the values of a field with the given formats.
	 *
	 * @param formats array like [ ["align", "center"], ["prefix", "$"] ]
	 * @param options of the rendering, see CFWQueryRendering.render()
	 ******************************************************************************************************/
	static createCustomizer(formats, options) {
		return (record, value, rendererName, fieldname) => {
			const span = $("<span>").addClass("cfwq-format").text(FieldFormatters.toText(value));
			FieldFormatters.applyFormats(span, value, formats, { record, rendererName, fieldname, options });
			return span;
		};
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static applyFormats(span, value, formats, cell) {
		for(const format of formats) {
			if(!Array.isArray(format) || format.length === 0) { continue; }
			const name = String(format[0]).toLowerCase();
			if(!Object.hasOwn(FieldFormatters.formatters, name)) { continue; }
			FieldFormatters.formatters[name](span, value, format.slice(1), cell);
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static toText(value) {
		if(value === null || value === undefined) { return ""; }
		return (typeof value === "object") ? JSON.stringify(value).replaceAll(",", ", ") : String(value);
	}

	/******************************************************************************************************
	 * Returns the text of the span as a number if it is one, otherwise the value.
	 ******************************************************************************************************/
	static getCurrentNumber(span, value) {
		const text = span.text().trim();
		return (text !== "" && !Number.isNaN(Number(text))) ? Number(text) : value;
	}

	//#####################################################################################################
	// Formatters
	//#####################################################################################################
	static formatAlign(span, value, [alignment]) {
		const lower = String(alignment ?? "center").toLowerCase();
		const clazz = ["left", "center"].includes(lower) ? lower : "right";
		span.removeClass("cfwq-left cfwq-center cfwq-right").addClass("cfwq-wide cfwq-"+clazz);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatBoolean(span, value, [trueBGColor, falseBGColor, trueTextColor, falseTextColor]) {

		span.addClass("cfwq-center");

		const lower = String(value).trim().toLowerCase();
		if(!["string", "boolean"].includes(typeof value) || (lower !== "true" && lower !== "false")) { return; }

		const isTrue = (lower === "true");
		CFWColors.colorizeElement(span, isTrue ? trueBGColor ?? "cfw-green" : falseBGColor ?? "cfw-red", "bg");
		CFWColors.colorizeElement(span, isTrue ? trueTextColor ?? "white" : falseTextColor ?? "white", "text");
	}

	/******************************************************************************************************
	 * Pairs of conditions and formats, the first one that matches is used:
	 *	['case'
	 *		, "<10"
	 *			, "green"
	 *		, [">=30", "<40"]
	 *			, ['css', 'border', '1px solid black']
	 *		, ["<=60", "OR", ">90"]
	 *			, [ ['css', 'border', '3px solid white'], ['css', 'background-color', 'red'] ]
	 *		, []
	 *			, "gray"		# default
	 *	]
	 ******************************************************************************************************/
	static formatCase(span, value, parameters, cell) {

		for(let i = 0; i + 1 < parameters.length; i += 2) {

			if(!FieldFormatters.matchesConditions(value, parameters[i])) { continue; }

			let format = parameters[i + 1];

			//---------------------------
			// A string is a color
			if(typeof format === "string") {
				CFWColors.colorizeElement(span, format, "bg");
				CFWColors.colorizeElement(span, "white", "text");
			}
			//---------------------------
			// One or multiple formats
			else if(Array.isArray(format) && format.length > 0) {
				if(!Array.isArray(format[0])) { format = [format]; }
				FieldFormatters.applyFormats(span, value, format, cell);
			}
			return;
		}
	}

	/******************************************************************************************************
	 * @param conditions a single condition, or an array with conditions which are combined with "AND" and "OR".
	 *        An empty array always matches.
	 ******************************************************************************************************/
	static matchesConditions(value, conditions) {

		if(!Array.isArray(conditions)) { conditions = [conditions]; }
		if(conditions.length === 0) { return true; }

		let hasMatched = null;
		let isAnd = true;
		for(const condition of conditions) {

			if(typeof condition === "string" && /^(and|or)$/i.test(condition)) {
				isAnd = (condition.toLowerCase() === "and");
				continue;
			}

			const result = FieldFormatters.matchesCondition(value, condition);
			if(hasMatched === null) { hasMatched = result; }
			else { hasMatched = isAnd ? (hasMatched && result) : (hasMatched || result); }
		}
		return hasMatched === true;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static matchesCondition(value, condition) {

		const isNull = (value === null || value === undefined);

		if(condition === null || condition === undefined) { return isNull; }
		if(typeof condition !== "string") { return !isNull && value === condition; }

		//---------------------------
		// Text
		const text = isNull ? "" : String(value);
		if(condition.startsWith("startsWith:")) { return text.startsWith(condition.substring(11)); }
		if(condition.startsWith("endsWith:")) { return text.endsWith(condition.substring(9)); }
		if(condition.startsWith("contains:")) { return text.includes(condition.substring(9)); }
		if(condition.startsWith("~=")) {
			try { return new RegExp(condition.substring(2)).test(text); }catch{ return false; }
		}

		//---------------------------
		// Comparison: as numbers if both are numbers, otherwise as text
		const [, operator, compareText] = condition.match(/^(==|!=|<=|>=|<|>)?([\s\S]*)$/);
		const trimmed = compareText.trim();

		const isNumber = !isNull && text.trim() !== "" && trimmed !== "" && !Number.isNaN(Number(text)) && !Number.isNaN(Number(trimmed));
		const left = isNumber ? Number(text) : text;
		const right = isNumber ? Number(trimmed) : compareText;

		if(operator === "!=") { return isNull || left !== right; }
		if(isNull) { return false; }
		switch(operator) {
			case "<=":	return left <= right;
			case ">=":	return left >= right;
			case "<":	return left < right;
			case ">":	return left > right;
			default:	return left === right;
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatCSS(span, value, [propertyName, propertyValue]) {
		if(RenderUtils.isNullOrEmpty(propertyName)) {
			propertyName = "font-weight";
			propertyValue ??= "bold";
		}
		span[0].style.setProperty(String(propertyName), String(propertyValue ?? ""));
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatDecimals(span, value, [precision]) {
		const number = FieldFormatters.getCurrentNumber(span, value);
		const decimals = Math.trunc(Number(precision ?? 2));
		if(typeof number === "number" && decimals >= 0 && decimals <= 100) { span.text(number.toFixed(decimals)); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatDuration(span, value, [unit]) {
		span.addClass("cfwq-wide cfwq-right");
		if(!RenderUtils.isNullOrEmpty(value) && !Number.isNaN(Number(value))) { span.text(CFWFormat.timeToDuration(value, unit)); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatIndicator(span, value, [excellent = 0, good = 20, warning = 40, emergency = 60, danger = 80, position = "right", isColorText = false]) {

		span.addClass("cfwq-bold");

		const style = CFWColors.getThresholdStyle(value, excellent, good, warning, emergency, danger);
		const isHighToLow = CFWColors.getThresholdDirection(excellent, good, warning, emergency, danger);
		const indicator = CFWColors.getThresholdIndicatorForStyle(style, isHighToLow);

		if(position === "right") { span.addClass("cfwq-wide cfwq-right").append("\u00a0", indicator); }
		else { span.prepend(indicator, "\u00a0"); }

		if(RenderUtils.isTrue(isColorText)) { CFWColors.colorizeElement(span, style, "text"); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatEa_sterE_ggs(span) {
		const parts = span.text().split(/[oO0]/);
		span.empty();
		parts.forEach((part, index) => {
			if(index > 0) {
				span.append($("<span>").addClass("cfwq-e"+"gg").css("background-color", CFWColors.randomSL(Math.floor(Math.random() * 360), 65, 100, 55, 70)));
			}
			span.append(document.createTextNode(part));
		});
	}

	/******************************************************************************************************
	 * @param target "blank" (default) for a new tab, "self" for the same tab, or the name of a window
	 ******************************************************************************************************/
	static formatLink(span, value, [linkText, displayAs, icon, target]) {

		if(RenderUtils.isNullOrEmpty(value)) { return; }

		const link = RenderUtils.createLink(value);
		if(link.is("span")) { span.text(String(value)).attr("title", link.attr("title")); return; }

		//---------------------------
		// Target
		const name = String(target ?? "blank").trim().toLowerCase().replace(/^_/, "");
		if(name === "self") { link.removeAttr("target"); }
		else if(!["blank", ""].includes(name) && /^[\w-]+$/.test(name)) { link.attr("target", name); }

		//---------------------------
		// Content
		if((displayAs ?? "button") === "button") { link.addClass("cfwq-btn"); }
		if(icon !== "") { link.append(RenderUtils.createIcon(icon ?? "fa-external-link-square-alt")); }

		const text = linkText ?? "Open Link";
		if(text !== "") { link.append(document.createTextNode("\u00a0"+text)); }
		link.attr("aria-label", text === "" ? String(value) : null);

		span.empty().append(link);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatList(span, value, [bulletType, paddingLeft, doLabelize]) {
		if(value !== null && typeof value === "object") {
			span.empty().addClass("cfwq-prewrap").append(
				CFWFormat.objectToHTMLList(value, bulletType ?? undefined, paddingLeft ?? undefined, RenderUtils.isTrue(doLabelize)));
		}else {
			span.addClass("cfwq-preline");
		}
	}

	/******************************************************************************************************
	 * Removes everything that was added by previous formats.
	 ******************************************************************************************************/
	static formatNone(span, value) {
		span.removeAttr("style").removeClass().addClass("cfwq-format").text(FieldFormatters.toText(value));
	}

	/******************************************************************************************************
	 * @param color true, false or "reverse"
	 ******************************************************************************************************/
	static formatNumber(span, value, [color]) {

		if(value === null || value === undefined) { FieldFormatters.formatShowNulls(span, value, true); return; }

		span.removeClass("cfwq-left cfwq-center").addClass("cfwq-right cfwq-wide");
		span.text(String(CFWFormat.numberSeparators(FieldFormatters.isObject(value) ? span.text() : value, "'", 3)));

		if(color !== false && String(color).toLowerCase() !== "false") {
			const isReverse = (color !== undefined && color !== null && !RenderUtils.isTrue(color));
			const style = CFWColors.getSplitThresholdStyle(value, isReverse ? -1 : 1, isReverse ? 1 : -1);

			span.addClass("cfwq-bold");
			if(style !== CFWStyle.notevaluated && style !== CFWStyle.none) { CFWColors.colorizeElement(span, style, "bg"); }
		}
	}

	static isObject(value) { return value !== null && typeof value === "object"; }

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatPercent(span, value, [greenThreshold, redThreshold, type, neutralColor]) {

		if(value === null || value === undefined) { FieldFormatters.formatShowNulls(span, value, true); return; }
		if(typeof value !== "number") { return; }

		type ??= "bg";
		span.addClass("cfwq-wide cfwq-right cfwq-bold");

		//------------------------------
		// Colors
		let style = CFWColors.getSplitThresholdStyle(value, greenThreshold ?? 0, redThreshold ?? 0);
		if(style === CFWStyle.notevaluated) { style = neutralColor ?? ""; }

		if(type === "bg" && style !== "") { CFWColors.colorizeElement(span, "white", "text"); }
		CFWColors.colorizeElement(span, style, type, "2px");

		//------------------------------
		// Text
		FieldFormatters.formatDecimals(span, value, [1]);
		span.text(((value > 0) ? "+" : "")+span.text()+" %");
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatSeparators(span, value, [separator, eachDigit]) {
		if(value === null || value === undefined) { FieldFormatters.formatShowNulls(span, value, true); return; }

		// the text and not the number, to keep zeros that were added by "decimals"
		span.text(String(CFWFormat.numberSeparators(span.text(), separator ?? "'", eachDigit ?? 3)));
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatShowNulls(span, value, isVisible) {
		if(value !== null && value !== undefined) { return; }

		if(RenderUtils.isTrue(isVisible)) { span.text("NULL").addClass("cfwq-badge cfwq-null"); }
		else { span.text("\u00a0"); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatThousands(span, value, [isBytes, decimals, addBlank]) {
		span.addClass("cfwq-right");
		if(value !== null && value !== undefined && !FieldFormatters.isObject(value)) {
			span.text(String(CFWFormat.numbersInThousands(value, decimals ?? 1, addBlank ?? true, isBytes ?? false)));
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatThreshold(span, value, [excellent = 0, good = 20, warning = 40, emergency = 60, danger = 80, type = "bg"]) {

		span.addClass("cfwq-right cfwq-bold");

		const style = CFWColors.getThresholdStyle(value, excellent, good, warning, emergency, danger);
		if(type === "bg") { CFWColors.colorizeElement(span, "white", "text"); }
		CFWColors.colorizeElement(span, style, type, "2px");
	}

	/******************************************************************************************************
	 * @param format a format of moment.js, the default does not need the library
	 ******************************************************************************************************/
	static formatTimestamp(span, value, [format]) {

		if(value === null || value === undefined) { return; }
		format ??= "yyyy-MM-DD HH:mm:ss";

		//---------------------------
		// Default formats
		const lower = String(format).replace("YYYY", "yyyy");
		const timestamp = CFWFormat.epochToTimestamp(value);
		if(timestamp !== "" && lower === "yyyy-MM-DD HH:mm:ss") { span.text(timestamp); return; }
		if(timestamp !== "" && lower === "yyyy-MM-DD") { span.text(timestamp.substring(0, 10)); return; }

		//---------------------------
		// Others
		const moment = Libraries.require("moment", "Formatting a time as '"+format+"'");
		const input = (typeof value === "string" && value.trim() !== "" && !Number.isNaN(Number(value))) ? Number(value) : value;
		const time = moment(FieldFormatters.isObject(input) ? null : input);
		if(time.isValid()) { span.text(time.format(String(format))); }
	}

	//#####################################################################################################
	// Special Formats
	//#####################################################################################################

	/******************************************************************************************************
	 * Values that contain their own format, like { format: "link", url: "https://...", label: "Open" }.
	 ******************************************************************************************************/
	static formatSpecial(span, value, parameters, cell) {

		if(typeof value === "string") {
			// text that is not JSON is shown as it is
			try { value = JSON.parse(value); }catch{ return; }
		}
		if(value === null || typeof value !== "object") { return; }

		switch(value.format) {
			case "boxplot":		FieldFormatters.formatSpecialBoxplot(span, value); break;
			case "css":			FieldFormatters.formatSpecialCSS(span, value); break;
			case "display":		FieldFormatters.formatSpecialDisplay(span, value, cell); break;
			case "link":		FieldFormatters.formatSpecialLink(span, value); break;
			case "subquery":	FieldFormatters.formatSpecialSubquery(span, value, cell); break;
			default:			break;
		}
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static setSize(span, object) {
		if(!RenderUtils.isNullOrEmpty(object.height)) { span[0].style.setProperty("height", String(object.height), "important"); }
		if(!RenderUtils.isNullOrEmpty(object.width)) { span[0].style.setProperty("width", String(object.width), "important"); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatSpecialBoxplot(span, object) {
		FieldFormatters.setSize(span, object);

		if(object.values === null || object.values === undefined) { FieldFormatters.formatShowNulls(span, null, true); }
		else if(typeof object.values === "object") { span.empty().append(CFWFormat.boxplot(object.values, object.color, object.epoch)); }
		else { span.text(String(object.values)); }
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatSpecialCSS(span, object) {
		span[0].style.cssText = String(object.style ?? "");

		if(object.value === null || object.value === undefined) { FieldFormatters.formatShowNulls(span, null, true); }
		else { span.text(FieldFormatters.toText(object.value)); }
	}

	/******************************************************************************************************
	 * Displays the result of another query in the cell.
	 ******************************************************************************************************/
	static formatSpecialDisplay(span, object, cell) {
		FieldFormatters.setSize(span, object);
		span.addClass("cfwq-nested");

		// a cell has no height of it's own, so charts and tiles would not be visible with a percentage
		if(RenderUtils.isNullOrEmpty(object.height) || String(object.height).trim().endsWith("%")) { span.addClass("cfwq-nested-auto"); }

		let queryResult = object.queryResults;
		if(RenderUtils.isNullOrEmpty(queryResult?.records)) { FieldFormatters.formatShowNulls(span, null, true); return; }
		if(typeof queryResult.records !== "object") { span.text(String(queryResult.records)); return; }
		if(!Array.isArray(queryResult.records)) { queryResult = { ...queryResult, records: [queryResult.records] }; }

		// the detected fields are the ones of the main result, the records in the cell have other fields
		const detectedFields = [...new Set(queryResult.records.flatMap(record => FieldFormatters.isObject(record) ? Object.keys(record) : []))];
		queryResult = { ...queryResult, detectedFields };

		cell.options.renderQueryResult(span.empty(), queryResult, cell.options);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static formatSpecialLink(span, object) {
		const link = RenderUtils.createLink(object.url, RenderUtils.isTrue(object.newtab));
		if(!RenderUtils.isNullOrEmpty(object.style)) { link[0].style.cssText = String(object.style); }
		span.empty().append(link.text(String(object.label ?? object.url ?? "")));
	}

	/******************************************************************************************************
	 * Shows a button that executes a query.
	 ******************************************************************************************************/
	static formatSpecialSubquery(span, object, cell) {
		const button = RenderUtils.createButton("", () => cell.options.openQuery(object.title, object.query));

		const hasIcon = (object.icon !== "");
		if(hasIcon) { button.append(RenderUtils.createIcon(object.icon ?? "fa-external-link-square-alt")); }

		// icons are only visible with Font Awesome, so the button would be empty without a label
		const label = String(object.label ?? "+");
		button.append(document.createTextNode((hasIcon && label !== "") ? "\u00a0"+label : label));
		if(label === "" || label === "+") { button.attr("aria-label", String(object.title ?? "Execute Query")); }

		span.empty().append(button);
	}
}
