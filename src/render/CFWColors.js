/**************************************************************************************************************
 * Contains the various color functions of CFW, see cfw_colors.js in the Java project.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "./Libraries.js";
import { RenderUtils } from "./RenderUtils.js";

/** Names of the colors for a status, CFW.style in the Java project. */
export const CFWStyle = {
	  green: "cfw-green"
	, limegreen: "cfw-limegreen"
	, yellow: "cfw-yellow"
	, orange: "cfw-orange"
	, red: "cfw-red"
	, disabled: "cfw-darkgray"
	, notevaluated: "cfw-gray"
	, none: "cfw-none"
};

export class CFWColors {

	/** Same values as in cfwquery.css, as [light, dark]. Needed for charts, they cannot use css classes. */
	static PALETTE = {
		  "cfw-green": ["#31c237", "#28a438"]
		, "cfw-limegreen": ["#a0dd3a", "#89bb35"]
		, "cfw-yellow": ["#ffd530", "#efbf00"]
		, "cfw-orange": ["#ff9d18", "#eb8905"]
		, "cfw-red": ["#eb1717", "#c70707"]
		, "cfw-blue": ["#0c62c0", "#0c62c0"]
		, "cfw-indigo": ["#6610f2", "#6610f2"]
		, "cfw-purple": ["#8b43c0", "#8b43c0"]
		, "cfw-pink": ["#e83e8c", "#e83e8c"]
		, "cfw-teal": ["#20c997", "#20c997"]
		, "cfw-cyan": ["#0894be", "#0894be"]
		, "cfw-info": ["#0894be", "#0894be"]
		, "cfw-white": ["#ffffff", "#ffffff"]
		, "cfw-lightgray": ["#dedede", "#dedede"]
		, "cfw-gray": ["#939393", "#939393"]
		, "cfw-darkgray": ["#545455", "#545455"]
		, "cfw-black": ["#000000", "#000000"]
	};

	/************************************************************************************************
	 * Returns the first value for light pages, and the second one for dark pages.
	 ************************************************************************************************/
	static lightDark(lightValue, darkValue) { return RenderUtils.isDark() ? darkValue : lightValue; }

	/************************************************************************************************
	 * Adds coloring to the element.
	 *
	 * @param element the JQuery element to colorize
	 * @param color either one of:
	 *      - a CSS color name
	 *      - an RGB color code starting with '#'
	 *      - CFW color class starting with 'cfw-'
	 * @param type either 'bg' | 'text' | 'border' | 'table'
	 * @param borderSize Optional size definition for the border.
	 ************************************************************************************************/
	static colorizeElement(element, color, type, borderSize = "1px") {

		if(RenderUtils.isNullOrEmpty(color)) { return; }
		color = String(color);

		//--------------------------------
		// Class
		const isClass = color.startsWith("cfw-");
		if(isClass && !/^cfw-[\w-]+$/.test(color)) { return; }

		const prefix = { bg: "bg-", text: "text-", border: "border-", table: "table-" }[type];
		if(prefix === undefined) { return; }

		if(isClass) {
			element.addClass(prefix+color);
			if(type === "border") { element.css({ "border-width": borderSize, "border-style": "solid" }); }
			return;
		}

		//--------------------------------
		// CSS color
		switch(type) {
			case "text":	element.css("color", color); break;
			case "border":	element.css("border", borderSize+" solid "+color); break;
			default:		element.css("background-color", color); break;
		}
	}

	/************************************************************************************************
	 * Creates an RGBA string like "rgba(112, 54, 210, 1)" from any color, used for charts.
	 ************************************************************************************************/
	static colorToRGBA(color, alpha = 1) {

		if(RenderUtils.isNullOrEmpty(color)) { return ""; }
		color = String(color).trim();

		//----------------------------
		// CFW Color
		if(color.startsWith("cfw-")) {
			const values = CFWColors.PALETTE[color];
			if(values === undefined) { return "rgba(0, 0, 0, 0)"; }
			color = CFWColors.lightDark(values[0], values[1]);
		}

		//----------------------------
		// RGBA and HSLA: adjust alpha
		if(/^(rgba|hsla)\(/i.test(color)) { return color.replace(/[\d.]+\s*\)$/, alpha+")"); }

		//----------------------------
		// Hex Color
		if(/^#[0-9a-f]{6}/i.test(color)) {
			const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
			return "rgba("+r+", "+g+", "+b+", "+alpha+")";
		}

		//----------------------------
		// Everything else: let the browser convert it
		const temp = document.createElement("div");
		temp.style.color = color;
		if(temp.style.color === "") { return "rgba(0, 0, 0, 0)"; }
		document.body.append(temp);
		const [r, g, b] = getComputedStyle(temp).color.match(/[\d.]+/g) ?? [0, 0, 0];
		temp.remove();
		return "rgba("+r+", "+g+", "+b+", "+alpha+")";
	}

	/************************************************************************************************
	 * Creates a random HSL string like "hsla(112, 54%, 60%, 1.0)" for the given Hue.
	 ************************************************************************************************/
	static randomSL(hue, minS, maxS, minL, maxL) {
		const random = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
		return "hsla("+(hue % 360)+","+random(minS, maxS)+"%,"+random(minL, maxL)+"%, 1.0)";
	}

	/************************************************************************************************
	 * Returns the style that indicates the status that is worse, green if both are null.
	 ************************************************************************************************/
	static getThresholdWorse(styleOne, styleTwo) {

		if(styleOne === null || styleOne === undefined) { return styleTwo ?? CFWStyle.green; }

		const order = [CFWStyle.green, CFWStyle.limegreen, CFWStyle.yellow, CFWStyle.orange, CFWStyle.red];
		return (order.indexOf(styleTwo) > order.indexOf(styleOne)) ? styleTwo : styleOne;
	}

	/************************************************************************************************
	 * Used to find the direction of the threshold.
	 * @return true if it is High to Low, false otherwise.
	 ************************************************************************************************/
	static getThresholdDirection(...thresholds) {
		const [first, second] = thresholds.filter(value => !RenderUtils.isNullOrEmpty(value));
		return !(second !== undefined && first < second);
	}

	/************************************************************************************************
	 * Returns a cfw style string for the value based on the defined thresholds e.g "cfw-green".
	 *
	 * You can define thresholds values increasing from Excellent to Danger, or from Danger to Excellent.
	 * You can let thresholds undefined/null to skip the color. Values below the lowest threshold value
	 * will result in CFWStyle.notevaluated.
	 ************************************************************************************************/
	static getThresholdStyle(value, excellent, good, warning, emergency, danger) {

		const thresholds = [excellent, good, warning, emergency, danger];

		if(value === undefined || Number.isNaN(Number(value)) || thresholds.every(RenderUtils.isNullOrEmpty)) { return CFWStyle.none; }

		const styles = [CFWStyle.green, CFWStyle.limegreen, CFWStyle.yellow, CFWStyle.orange, CFWStyle.red];
		const pairs = thresholds.map((threshold, index) => [threshold, styles[index]]);
		if(!CFWColors.getThresholdDirection(...thresholds)) { pairs.reverse(); }

		for(const [threshold, style] of pairs) {
			if(!RenderUtils.isNullOrEmpty(threshold) && value >= threshold) { return style; }
		}
		return CFWStyle.notevaluated;
	}

	/************************************************************************************************
	 * Evaluates two threshholds going in opposite directions, for example:
	 *   - green is 10, everything >=10 will be green
	 *   - red is -10, everything <=-10 will be red
	 ************************************************************************************************/
	static getSplitThresholdStyle(value, green, red) {

		if(value === undefined || Number.isNaN(Number(value))
		|| (RenderUtils.isNullOrEmpty(green) && RenderUtils.isNullOrEmpty(red)) ) {
			return CFWStyle.none;
		}

		const hasGreen = !RenderUtils.isNullOrEmpty(green);
		const hasRed = !RenderUtils.isNullOrEmpty(red);

		if(green < red) {
			if(hasRed && value >= red) { return CFWStyle.red; }
			if(hasGreen && value <= green) { return CFWStyle.green; }
		}else {
			if(hasGreen && value >= green) { return CFWStyle.green; }
			if(hasRed && value <= red) { return CFWStyle.red; }
		}
		return CFWStyle.notevaluated;
	}

	/************************************************************************************************
	 * Returns a colored arrow for the given threshold style and direction.
	 ************************************************************************************************/
	static getThresholdIndicatorForStyle(style, isHighToLow) {

		const rotations = {
			  [CFWStyle.green]: isHighToLow ? 0 : 180
			, [CFWStyle.limegreen]: isHighToLow ? 45 : 135
			, [CFWStyle.yellow]: 90
			, [CFWStyle.orange]: isHighToLow ? 135 : 45
			, [CFWStyle.red]: isHighToLow ? 180 : 0
		};

		const indicator = $("<span>").addClass("cfwq-indicator").attr("aria-hidden", "true");
		CFWColors.colorizeElement(indicator, style, "text");

		if(style === CFWStyle.notevaluated) { return indicator.text("\u2212"); }
		return indicator.text("\u2191").css("transform", "rotate("+(rotations[style] ?? 90)+"deg)");
	}
}
