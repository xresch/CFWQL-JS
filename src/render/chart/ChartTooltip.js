/**************************************************************************************************************
 * The tooltip of the charts. The original creates it as a string with HTML, here every text is a text node:
 * labels can contain anything.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWFormat } from "../CFWFormat.js";
import { $ } from "../Libraries.js";
import { RenderUtils } from "../RenderUtils.js";

export class ChartTooltip {

	static ID = "cfwq-chart-tooltip";

	/******************************************************************************************************
	 * Used for the option plugins.tooltip.external of Chart.js.
	 ******************************************************************************************************/
	static show(context) {

		const { chart, tooltip } = context;

		//---------------------------------
		// Hide
		if(tooltip.opacity === 0 || !chart.canvas?.isConnected) { ChartTooltip.hide(); return; }

		//---------------------------------
		// Create element on first use
		let element = $(document.getElementById(ChartTooltip.ID));
		if(element.length === 0) {
			element = RenderUtils.createRoot().attr({ id: ChartTooltip.ID, role: "tooltip" }).addClass("cfwq-chart-tooltip");
			$(document.body).append(element);
		}
		element.empty().append(ChartTooltip.createContent(chart, tooltip)).show();

		//---------------------------------
		// Position, always inside of the window
		const canvas = chart.canvas.getBoundingClientRect();
		const size = element[0].getBoundingClientRect();
		const left = Math.min(canvas.left + tooltip.caretX + 10, window.innerWidth - size.width - 5);
		const top = Math.min(canvas.top + tooltip.caretY + 10, window.innerHeight - size.height - 5);
		element.css({ left: Math.max(0, left)+"px", top: Math.max(0, top)+"px" });
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static hide() { document.getElementById(ChartTooltip.ID)?.remove(); }

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createContent(chart, tooltip) {

		const content = $("<div>");
		for(const title of tooltip.title ?? []) {
			content.append($("<div>").addClass("cfwq-bold").text(String(title)));
		}

		(tooltip.dataPoints ?? []).forEach((point, index) => {
			const colors = tooltip.labelColors?.[index] ?? {};
			const box = $("<span>").addClass("cfwq-color-box").css({
				  "background-color": String(colors.backgroundColor ?? "")
				, "border-color": String(colors.borderColor ?? "")
			});
			content.append($("<div>").append(box, document.createTextNode(ChartTooltip.createText(chart, point))));
		});
		return content;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createText(chart, point) {

		//---------------------------------
		// Gantt: start and end
		if(Array.isArray(point.raw)) {
			return CFWFormat.epochToTimestamp(point.raw[0])+" to "+CFWFormat.epochToTimestamp(point.raw[1]);
		}

		//---------------------------------
		// Pie and doughnut: a number, radar and polar: r, others: x or y
		const parsed = point.parsed;
		const value = (parsed === null || typeof parsed !== "object")
						? parsed
						: ((chart.options.indexAxis === "y") ? parsed.x : parsed.y) ?? parsed.r;

		const text = Number.isNaN(value) ? null : CFWFormat.numbersInThousands(value, 1, false, false);
		return String(point.dataset?.label ?? "")+": "+(RenderUtils.isNullOrEmpty(text) ? "-" : text);
	}
}
