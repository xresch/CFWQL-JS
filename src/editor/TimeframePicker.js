/**************************************************************************************************************
 * Lets the user choose the earliest and the latest time for a query: a preset like "Last 1 hour", any other
 * offset from now, or a custom time. The arrows shift the time by its own duration.
 * See cfw_initializeTimeframePicker() in cfw_fields.js of the Java project.
 *
 * The value has the same format as the settings of CFWQuery.timeframe(). An offset stays an offset, so every
 * execution of a query uses the current time.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { $ } from "../render/Libraries.js";
import { RenderUtils } from "../render/RenderUtils.js";
import { CFWTimeframe } from "../runtime/ported/CFWTimeframe.js";
import { XRTimeUnit } from "../runtime/ported/XRTimeUnit.js";

export class TimeframePicker {

	static DEFAULT_OFFSET = "1-h";

	static PRESETS = ["5-m", "15-m", "30-m", "1-h", "2-h", "4-h", "6-h", "12-h", "24-h"
					, "2-d", "7-d", "14-d", "1-M", "2-M", "3-M", "6-M", "12-M", "24-M"];

	static UNITS = ["s", "m", "h", "d", "M", "y"];

	/** An offset can't start before the year 1, the date fields of a browser do not support it. */
	static MIN_TIME = Date.parse("0001-01-01T00:00:00Z");

	static idCounter = 0;

	value = {};
	isOpen = false;

	/******************************************************************************************************
	 * @param settings initial time frame, see CFWQuery.timeframe(). The default is the last hour.
	 * @param onChange function(settings), called when the user has chosen another time frame
	 ******************************************************************************************************/
	constructor(settings, onChange) {
		this.onChange = onChange;
		this.id = "cfwq-timeframe-"+(++TimeframePicker.idCounter);
		this.createElements();
		this.setValue(settings);
	}

	//#####################################################################################################
	// Value
	//#####################################################################################################

	/******************************************************************************************************
	 * Returns { offset } or { earliest, latest }.
	 ******************************************************************************************************/
	getValue() { return { ...this.value }; }

	/******************************************************************************************************
	 * Does not call onChange. The settings are not checked, mistakes are reported when a query is executed.
	 ******************************************************************************************************/
	setValue(settings) {
		this.value = CFWTimeframe.toSettings(settings);
		if(this.value.offset == null && this.value.earliest == null && this.value.latest == null) {
			this.value.offset = TimeframePicker.DEFAULT_OFFSET;
		}
		this.update();
	}

	/******************************************************************************************************
	 * Returns the amount and the unit of an offset like "30-m", or null if it is not valid.
	 ******************************************************************************************************/
	static parseOffset(offset) {
		const [, count, unit] = /^(\d+)-(\w+)$/.exec(String(offset)) ?? [];
		return TimeframePicker.UNITS.includes(unit) ? { count: Number(count), unit } : null;
	}

	/******************************************************************************************************
	 * Returns the time that would be used at this moment, in milliseconds. Same rules as for a query: the
	 * last 30 minutes if there is a mistake in the settings.
	 ******************************************************************************************************/
	getRange() {
		const now = Date.now();
		const { offset, earliest, latest } = this.value;

		if(offset != null) {
			const { count, unit } = TimeframePicker.parseOffset(offset) ?? { count: 30, unit: "m" };
			return { earliest: XRTimeUnit.valueOf(unit).offset(now, -count), latest: now };
		}

		const end = Number(latest ?? now);
		const start = Number(earliest ?? XRTimeUnit.m.offset(end, -30));
		return (Number.isFinite(start) && Number.isFinite(end)) ? { earliest: start, latest: end }
					: { earliest: XRTimeUnit.m.offset(now, -30), latest: now };
	}

	/******************************************************************************************************
	 * Moves the time frame by its own duration.
	 * @param direction "earlier" or "later"
	 ******************************************************************************************************/
	shift(direction) {
		const { earliest, latest } = this.getRange();
		const duration = latest - earliest;
		this.choose((direction === "earlier") ? { earliest: earliest - duration, latest: earliest } : { earliest: latest, latest: latest + duration });
	}

	/******************************************************************************************************
	 * Used for everything the user does.
	 ******************************************************************************************************/
	choose(time) {
		const { clientTimezoneOffset } = this.value;
		this.close(true);
		this.setValue((clientTimezoneOffset == null) ? time : { ...time, clientTimezoneOffset });
		this.onChange(this.getValue());
	}

	//#####################################################################################################
	// Format
	//#####################################################################################################

	/******************************************************************************************************
	 * Returns a text like "Last 15 minutes".
	 ******************************************************************************************************/
	static formatOffset(offset) {
		const parsed = TimeframePicker.parseOffset(offset);
		if(parsed === null) { return String(offset); }

		const name = XRTimeUnit.valueOf(parsed.unit).longName();
		return "Last "+parsed.count+" "+((parsed.count === 1) ? name.slice(0, -1) : name);
	}

	/******************************************************************************************************
	 * Returns a text like "14:00 to 15:00" or "3 Mar 08:00 to 5 Mar 17:30", in the time zone of the browser.
	 * Only contains what is needed, see cfw_format_timerangeToString() in the Java project.
	 ******************************************************************************************************/
	static formatRange(earliest, latest) {
		const dates = [new Date(earliest), new Date(latest)];
		const today = new Date();
		const isAny = getPart => dates.some(date => getPart(date) !== getPart(today));

		const hasYear = isAny(date => date.getFullYear());
		const hasDay = hasYear || isAny(date => date.toDateString());

		return dates.map(date => {
			const parts = [];
			if(hasDay) { parts.push(date.getDate(), date.toLocaleDateString("en-US", { month: "short" })); }
			if(hasYear) { parts.push(date.getFullYear()); }
			// two times on the same day would look the same without it
			if(!hasYear || dates[0].toDateString() === dates[1].toDateString()) { parts.push(TimeframePicker.toTimeInput(date)); }
			return parts.join(" ");
		}).join(" to ");
	}

	/******************************************************************************************************
	 * Values for the fields of the browser, "2026-12-29" and "14:05", in the time zone of the browser.
	 ******************************************************************************************************/
	static toDateInput(date) {
		return [String(date.getFullYear()).padStart(4, "0"), String(date.getMonth()+1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
	}
	static toTimeInput(date) { return String(date.getHours()).padStart(2, "0")+":"+String(date.getMinutes()).padStart(2, "0"); }

	//#####################################################################################################
	// Elements
	//#####################################################################################################

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createElements() {

		this.toggleButton = RenderUtils.createButton("", () => { if(this.isOpen) { this.close(); } else { this.open(); } })
				.addClass("cfwq-timeframe-toggle").attr({ "aria-expanded": "false", "aria-controls": this.id });

		this.dropdown = $("<div>").addClass("cfwq-timeframe-dropdown").attr({ id: this.id, role: "group", "aria-label": "Time Frame" }).append(
			  this.createSection("Presets", this.createPresets())
			, this.createSection("Relative Time", this.createRelativeTime())
			, this.createSection("Custom Time", this.createCustomTime()));

		this.element = $("<div>").addClass("cfwq-timeframe").append(
			  RenderUtils.createButton("\u2039", () => this.shift("earlier")).attr({ "aria-label": "Earlier", title: "Earlier" })
			, this.toggleButton
			, RenderUtils.createButton("\u203a", () => this.shift("later")).attr({ "aria-label": "Later", title: "Later" })
			, this.dropdown);

		this.element.on("keydown", event => {
			if(event.key !== "Escape" || !this.isOpen) { return; }
			event.stopPropagation();
			this.close(true);
		});
		// leaving it with the keyboard
		this.element.on("focusout", event => {
			if(event.relatedTarget && !this.element[0].contains(event.relatedTarget)) { this.close(); }
		});

		this.closeOutside = event => { if(!this.element[0].contains(event.target)) { this.close(); } };
	}

	/******************************************************************************************************
	 * One of the sections of the dropdown, only one of them is open.
	 ******************************************************************************************************/
	createSection(title, content) {
		const section = $("<div>").addClass("cfwq-timeframe-section");
		const id = this.id+"-"+title.toLowerCase().replace(/\W+/g, "-");

		const button = $("<button>").attr({ type: "button", "aria-expanded": "false", "aria-controls": id }).addClass("cfwq-timeframe-title")
				.append($("<span>").addClass("cfwq-panel-arrow").attr("aria-hidden", "true").text("\u203a"), document.createTextNode(title))
				.on("click", () => this.showSection(section));

		return section.append(button, content.addClass("cfwq-timeframe-content").attr("id", id));
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	showSection(section) {
		for(const element of this.dropdown.children(".cfwq-timeframe-section").get()) {
			const isShown = (element === section[0]);
			$(element).children(".cfwq-timeframe-title").attr("aria-expanded", String(isShown));
			$(element).children(".cfwq-timeframe-content").toggle(isShown);
		}
		this.showProblem(null);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createPresets() {
		this.presetButtons = TimeframePicker.PRESETS.map(offset =>
			$("<button>").attr({ type: "button", "data-offset": offset }).addClass("cfwq-timeframe-preset")
				.text(TimeframePicker.formatOffset(offset)).on("click", () => this.choose({ offset })));
		return $("<div>").addClass("cfwq-timeframe-presets").append(this.presetButtons);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createRelativeTime() {
		this.countInput = $("<input>").attr({ type: "number", min: "1", step: "1", "aria-label": "Amount" });
		this.unitSelect = $("<select>").attr("aria-label", "Unit")
				.append(TimeframePicker.UNITS.map(unit => $("<option>").attr("value", unit).text(XRTimeUnit.valueOf(unit).longName())));

		const row = $("<div>").addClass("cfwq-timeframe-row").append($("<span>").text("Last"), this.countInput, this.unitSelect);
		return this.createForm([row], () => this.confirmRelativeTime());
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	createCustomTime() {
		this.customInputs = {};
		const rows = ["Earliest", "Latest"].map(label => {
			const date = $("<input>").attr({ type: "date", "aria-label": label+" Date" });
			const time = $("<input>").attr({ type: "time", "aria-label": label+" Time" });
			this.customInputs[label.toLowerCase()] = { date, time };
			return $("<div>").addClass("cfwq-timeframe-row").append($("<span>").text(label), date, time);
		});
		return this.createForm(rows, () => this.confirmCustomTime());
	}

	/******************************************************************************************************
	 * Not a real form: the editor could be placed in a form of the website.
	 ******************************************************************************************************/
	createForm(rows, onConfirm) {
		return $("<div>").append(rows, RenderUtils.createButton("Confirm", onConfirm)).on("keydown", "input, select", event => {
			if(event.key !== "Enter") { return; }
			event.preventDefault();
			onConfirm();
		});
	}

	//#####################################################################################################
	// Behavior
	//#####################################################################################################

	/******************************************************************************************************
	 * Shows the current value everywhere.
	 ******************************************************************************************************/
	update() {
		const { offset } = this.value;
		const { earliest, latest } = this.getRange();

		this.toggleButton.text((offset != null) ? TimeframePicker.formatOffset(offset) : TimeframePicker.formatRange(earliest, latest));
		for(const button of this.presetButtons) { button.attr("aria-pressed", String(button.attr("data-offset") === offset)); }

		const { count, unit } = TimeframePicker.parseOffset(offset) ?? { count: 4, unit: "h" };
		this.countInput.val(count);
		this.unitSelect.val(unit);

		for(const [name, millis] of Object.entries({ earliest, latest })) {
			const date = new Date(millis);
			this.customInputs[name].date.val(TimeframePicker.toDateInput(date));
			this.customInputs[name].time.val(TimeframePicker.toTimeInput(date));
		}
	}

	/******************************************************************************************************
	 * Opens the section that contains the current value.
	 ******************************************************************************************************/
	open() {
		this.isOpen = true;
		// the custom time of an offset depends on the current time
		this.update();

		const { offset } = this.value;
		const index = (offset == null) ? 2 : (TimeframePicker.PRESETS.includes(offset) ? 0 : 1);
		this.showSection(this.dropdown.children(".cfwq-timeframe-section").eq(index));

		this.element.addClass("cfwq-timeframe-open");
		this.toggleButton.attr("aria-expanded", "true");
		document.addEventListener("mousedown", this.closeOutside, true);
	}

	/******************************************************************************************************
	 * @param hasFocus true to set the focus to the button, otherwise it would be lost with the dropdown
	 ******************************************************************************************************/
	close(hasFocus = false) {
		if(!this.isOpen) { return; }
		this.isOpen = false;
		if(hasFocus) { this.toggleButton.trigger("focus"); }

		this.showProblem(null);
		this.element.removeClass("cfwq-timeframe-open");
		this.toggleButton.attr("aria-expanded", "false");
		document.removeEventListener("mousedown", this.closeOutside, true);
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	confirmRelativeTime() {
		const count = Number(this.countInput.val());
		const unit = String(this.unitSelect.val());

		if(!Number.isInteger(count) || count < 1) { this.showProblem("The amount has to be a whole number and at least 1."); return; }

		// also false if the date is not valid
		const isPossible = count < 2**31 && XRTimeUnit.valueOf(unit).offset(Date.now(), -count) >= TimeframePicker.MIN_TIME;
		if(!isPossible) { this.showProblem("The amount is too high."); return; }

		this.choose({ offset: count+"-"+unit });
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	confirmCustomTime() {
		const [earliest, latest] = [this.customInputs.earliest, this.customInputs.latest]
				.map(({ date, time }) => new Date(date.val()+"T"+time.val()).getTime());

		if(Number.isNaN(earliest) || Number.isNaN(latest)) { this.showProblem("Enter a date and a time for earliest and latest."); return; }
		if(earliest >= latest) { this.showProblem("Earliest time has to be before latest time."); return; }

		this.choose({ earliest, latest });
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	showProblem(message) {
		this.dropdown.children(".cfwq-message").remove();
		if(message !== null) { this.dropdown.append(RenderUtils.createMessage("ERROR", message)); }
	}
}
