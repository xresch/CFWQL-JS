/**************************************************************************************************************
 * Creates the options for Chart.js.
 *
 * The original changes the defaults of Chart.js and registers plugins for all charts. Here everything is set
 * per chart, so that other charts of the website are not affected.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors } from "../CFWColors.js";
import { CFWFormat } from "../CFWFormat.js";
import { Libraries } from "../Libraries.js";
import { RenderUtils } from "../RenderUtils.js";
import { ChartTooltip } from "./ChartTooltip.js";

const isSet = value => !RenderUtils.isNullOrEmpty(value);
const numberOrUndefined = value => (isSet(value) && Number.isFinite(Number(value))) ? Number(value) : undefined;

export class ChartOptions {

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static create(settings) {

		const textColor = CFWColors.lightDark("rgba(60, 60, 60, 1)", "rgba(190, 190, 190, 1)");
		const isIndexY = (settings.indexAxis === "y");

		const options = {
			  responsive: true
			, maintainAspectRatio: false
			, resizeDelay: 100
			, animation: false
			, color: textColor
			, indexAxis: settings.indexAxis
			, layout: { padding: 0 }
			, elements: { point: { radius: numberOrUndefined(settings.pointradius) ?? 0 } }
			, scales: ChartOptions.createScales(settings, textColor)
			, plugins: {
				  title: { display: false, color: textColor }
				, legend: {
					  display: RenderUtils.isTrue(settings.showlegend)
					, position: settings.legendpos
					, align: settings.legendalign
					, labels: { boxWidth: 16, color: textColor }
				}
				, tooltip: {
					  enabled: false
					, mode: settings.tooltipmode
					, intersect: (settings.tooltipmode !== "index")
					, external: ChartTooltip.show
				}
				// is ignored if the plugin is not loaded
				, datalabels: { display: false }
			}
		};

		//----------------------------------
		// Point Labels
		if(settings.hasPointLabels) {
			options.plugins.datalabels = {
				  display: true
				, color: CFWColors.lightDark("black", "white")
				, align: isIndexY ? "right" : "top"
				, clamp: true
				, formatter: value => {
					const number = (value !== null && typeof value === "object") ? (isIndexY ? value.x : value.y) : value;
					return isSet(number) ? CFWFormat.numbersInThousands(number, 1, false, false) : "";
				}
			};
		}

		//----------------------------------
		// Thresholds
		if(settings.hasThresholds) {
			options.plugins.annotation = { annotations: ChartOptions.createAnnotations(settings.thresholds, isIndexY ? "x" : "y") };
		}

		//----------------------------------
		// Zoom
		if(settings.hasZoom) {
			options.plugins.zoom = { zoom: {
				  drag: { enabled: true }
				, mode: "x"
				, onZoomComplete: ({ chart }) => settings.onZoom(chart)
			} };
		}

		return options;
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createScales(settings, textColor) {

		const yMinMax = { suggestedMin: numberOrUndefined(settings.ymin), suggestedMax: numberOrUndefined(settings.ymax) };
		const toColor = (color, alpha) => isSet(color) ? CFWColors.colorToRGBA(color, alpha) : CFWColors.colorToRGBA(textColor, alpha);

		// grid lines have the color as it was defined, titles and labels are never transparent
		const gridColor = (color, defaultAlpha) =>
				!isSet(color) ? toColor(null, defaultAlpha) : String(color).startsWith("cfw-") ? toColor(color, 1) : String(color);
		const xGrid = gridColor(settings.xcolor, 0.1);
		const yGrid = gridColor(settings.ycolor, 0.2);

		//----------------------------------
		// Pie, Doughnut, Radar and Polar
		if(["pie", "doughnut"].includes(settings.type)) { return {}; }
		if(settings.isCategoryChart) {
			return { r: {
				  ...yMinMax
				, beginAtZero: true
				, grid: { color: xGrid }
				, angleLines: { color: yGrid }
				, pointLabels: { color: textColor }
				, ticks: { showLabelBackdrop: false, color: textColor }
			} };
		}

		//----------------------------------
		// Others
		const isShowAxes = RenderUtils.isTrue(settings.showaxes);
		const isStacked = RenderUtils.isTrue(settings.stacked);

		const createScale = (type, grid, color, label) => ({
			  display: isShowAxes
			, type: type
			, stacked: isStacked
			, grid: { display: true, color: grid }
			, border: { display: false }
			, title: { display: isSet(label), text: String(label ?? ""), color: toColor(color, 1) }
			, ticks: { autoSkip: true, autoSkipPadding: 15, color: toColor(color, 1) }
		});

		const x = createScale(settings.xtype, xGrid, settings.xcolor, settings.xlabel);
		const y = { ...createScale(settings.ytype, yGrid, settings.ycolor, settings.ylabel), ...yMinMax };

		x.offset = true;
		if(isSet(settings.xmin)) { x.min = settings.xmin; }
		// Chart.js would handle the names of the rows as dates, and the axis would start in the year 1970
		if(settings.isGantt) { x.labels = []; }

		if(settings.xtype === "time") {
			x.time = { minUnit: settings.xminunit };
			if(isSet(settings.timeformat)) { x.time.parser = String(settings.timeformat); }
			x.ticks.major = { enabled: true };
		}else if(settings.isTimeWithoutAdapter) {
			x.ticks.callback = value => CFWFormat.epochToTimestamp(value);
		}

		if(settings.ytype === "category") { y.ticks.autoSkip = false; }
		// would replace the labels of horizontal charts
		else if(settings.indexAxis !== "y" && settings.ytype !== "time") {
			y.ticks.callback = value => CFWFormat.numbersInThousands(value, 1, false, false);
		}
		return { x, y };
	}

	/******************************************************************************************************
	 * @param thresholds like [ [min, max, color, label], ... ], everything except min can be omitted
	 * @param axis the axis with the values
	 ******************************************************************************************************/
	static createAnnotations(thresholds, axis) {

		const annotations = {};
		thresholds.forEach((threshold, index) => {
			if(!Array.isArray(threshold)) { return; }
			const [min, max, color, label] = threshold;

			const box = {
				  type: "box"
				, backgroundColor: CFWColors.colorToRGBA(isSet(color) ? color : "cfw-info", 0.33)
				, borderWidth: 0
				, drawTime: "beforeDatasetsDraw"
			};
			// null means there is no limit in this direction
			if(isSet(min)) { box[axis+"Min"] = min; }
			if(isSet(max)) { box[axis+"Max"] = max; }
			if(isSet(label)) {
				box.label = {
					  display: true
					, content: String(label)
					, color: CFWColors.lightDark("black", "white")
					, position: { x: "start", y: "start" }
					, drawTime: "afterDatasetsDraw"
				};
			}
			annotations["box"+index] = box;
		});
		return annotations;
	}

	/******************************************************************************************************
	 * Returns the plugins this chart needs. Plugins that have already been registered must not be added again.
	 ******************************************************************************************************/
	static createPlugins(Chart, settings) {

		const isRegistered = plugin => {
			try { Chart.registry.getPlugin(plugin.id); return true; }catch{ return false; }
		};

		//----------------------------------
		// The annotation plugin does not work for a single chart: the defaults of its elements, like
		// "display: true", are only set when it is registered. Without them, the thresholds would silently
		// not be drawn. It draws nothing in charts without annotations.
		if(settings.hasThresholds) {
			const annotation = Libraries.get("ChartAnnotation");
			if(!isRegistered(annotation)) { Chart.register(annotation); }
		}

		//----------------------------------
		// The others have all of their defaults in the plugin itself
		const needed = [
			  settings.hasPointLabels ? Libraries.get("ChartDataLabels") : null
			, settings.hasZoom ? Libraries.get("ChartZoom") : null
		];
		return [ChartOptions.WAIT_FOR_LAYOUT, ChartOptions.STOP_AFTER_DESTROY, ...needed.filter(plugin => plugin !== null && !isRegistered(plugin))];
	}

	/******************************************************************************************************
	 * Chart.js draws a chart that is added to the page before it's layout is calculated, if there is a
	 * "resizeDelay". Plugins like the one for annotations throw an error in this case. The chart is drawn as
	 * soon as the layout is ready.
	 ******************************************************************************************************/
	static WAIT_FOR_LAYOUT = {
		  id: "cfwqWaitForLayout"
		, beforeRender: chart => chart.chartArea !== undefined
	};

	/******************************************************************************************************
	 * With a "resizeDelay", Chart.js updates a chart some time after its size has changed, even if it has been
	 * destroyed in the meantime. This throws an error, for example if a query is executed again.
	 ******************************************************************************************************/
	static STOP_AFTER_DESTROY = {
		  id: "cfwqStopAfterDestroy"
		, afterDestroy: chart => { chart.update = () => {}; }
	};
}
