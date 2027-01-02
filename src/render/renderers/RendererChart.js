/**************************************************************************************************************
 * Displays the records as one or multiple charts.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { ChartDatasets } from "../chart/ChartDatasets.js";
import { ChartOptions } from "../chart/ChartOptions.js";
import { $, Libraries } from "../Libraries.js";
import { Overlays } from "../Overlays.js";
import { RendererRegistry } from "../RendererRegistry.js";
import { RenderUtils } from "../RenderUtils.js";

const NAME = "chart";

/** type in the query >> settings, the default type for Chart.js is 'line' */
const CHART_TYPES = {
	  line: {}
	, steppedline: { stepped: "middle" }
	, area: { doFill: true }
	, steppedarea: { doFill: true, stepped: "middle" }
	, bar: { type: "bar", doFill: true }
	, scatter: { type: "scatter" }
	, sparkline: { isSpark: true }
	, sparkarea: { isSpark: true, doFill: true }
	, sparkbar: { isSpark: true, type: "bar", doFill: true }
	, pie: { type: "pie", isCategoryChart: true }
	, doughnut: { type: "doughnut", isCategoryChart: true }
	, radar: { type: "radar", isCategoryChart: true }
	, polar: { type: "polarArea", isCategoryChart: true }
	, polararea: { type: "polarArea", isCategoryChart: true }
	, gantt: { type: "bar", isGantt: true, doFill: true }
};

const DEFAULT_SETTINGS = {
	// The type of the chart, see CHART_TYPES. For gantt, xfield contains the start and yfield the end
	charttype: "line",
	// How the input data should be handled: groupbytitle|arrays|datapoints|datasets, see ChartDatasets
	datamode: "groupbytitle",
	// How the data should be aggregated for category charts(pie|doughnut|radar|polar), either: sum|avg|count
	aggregation: "sum",
	// stack the bars, lines etc...
	stacked: false,
	// show or hide the legend
	showlegend: true,
	// position of the legend: auto|top|bottom|left|right
	legendpos: "auto",
	// alignment of the legend: start|center|end
	legendalign: "center",
	// show or hide the axes, useful to create sparkline like charts
	showaxes: true,
	// swap the axes, e.g. to make a bar chart horizontal
	swapaxes: false,
	// if true, connect lines if there is a gap in the data
	spangaps: false,
	// The names of the fields which contain the values for the axes. yfield can be an array
	xfield: null,
	yfield: null,
	// The labels for the axes
	xlabel: null,
	ylabel: null,
	// The minimum value for the x axis
	xmin: null,
	// The suggested minimum and maximum value for the y axis
	ymin: 0,
	ymax: null,
	// the type of the axes: linear|logarithmic|category|time
	xtype: "time",
	ytype: "linear",
	// the radius for the points shown on line and area charts
	pointradius: 0,
	// toggle if the value should be displayed on points
	pointlabels: false,
	// the tension of the line from 0 to 1
	tension: 0,
	// the padding of the chart
	padding: "5px",
	// the height of the chart(s), as percent or pixel value like 100px, 50% etc...
	height: "100%",
	// the colors of the axes and the grid lines
	xcolor: null,
	ycolor: null,
	// the minimum unit used to display time: millisecond|second|minute|hour|day|week|month|quarter|year
	xminunit: "millisecond",
	// the format of moment.js used to parse the time
	timeformat: null,
	// an array of colors used for the charts
	colors: null,
	// an array of thresholds in the format [ [minValue, maxValue, color, label], ...]
	thresholds: null,
	// if true, show the data of the chart
	details: false,
	// the name of the renderer used for the details
	detailsrenderer: "table",
	// size of the details in percent
	detailssize: 50,
	// position of the details, either one of: bottom|right|left
	detailsposition: "bottom",
	// if true, each series is drawn in its own chart
	multichart: false,
	// the fields the multicharts should be grouped by. Should be equal or a subset of the by-parameters
	multichartby: [],
	// toogle if multicharts have a title
	multicharttitle: false,
	// define the number of columns for multicharts
	multichartcolumns: 1,
	// toggle zooming of charts, null: true if the plugin is available
	zoom: null,
	// trigger the event "cfwquery:zoom" after zooming, the website can react to it
	zoomrefresh: false
};

const toArray = value => RenderUtils.isNullOrEmpty(value) ? [] : Array.isArray(value) ? value : [value];
const toSize = value => /^\s*[\d.]+\s*$/.test(String(value)) ? Number(value)+"px" : String(value);

export function renderChart(renderDef) {

	const Chart = Libraries.require("Chart", "Displaying charts");
	const wrapper = $("<div>").addClass("cfwq-charts");
	const settings = prepareSettings(renderDef.getSettings(NAME, DEFAULT_SETTINGS), message => wrapper.append(message));

	//========================================
	// Title: used as the name of the series
	if(renderDef.titleformat === null) {
		renderDef = renderDef.with({ titleformat: renderDef.titlefields.map((name, index) => name+'="{'+index+'}"').join(" / ") });
	}

	//========================================
	// Create Charts
	const datasets = ChartDatasets.create(renderDef, settings);
	if(!settings.isCategoryChart && !settings.isGantt) {
		for(const dataset of datasets) {
			if(settings.isTimeWithoutAdapter) { convertTimes(dataset); }
			dataset.data = ChartDatasets.sortByX(dataset.data);
		}
	}

	const chartDataArray = createChartData(datasets, settings);
	for(const chartData of chartDataArray) {

		//--------------------------------
		// Workspace: the canvas cannot change the size of its parent, otherwise it could grow endlessly
		const canvas = $("<canvas>").attr("role", "img").attr("aria-label", "Chart: "+chartData.datasets.map(dataset => dataset.label).join(", "));
		const area = $("<div>").addClass("cfwq-chart-area").append($("<div>").addClass("cfwq-chart-canvas").append(canvas));
		const item = $("<div>").addClass("cfwq-chart").append(area)
						.css({ width: (100 / settings.columns)+"%", height: settings.height, padding: String(settings.padding) });
		item.toggleClass("cfwq-chart-auto", settings.height.endsWith("%"));
		item.toggleClass("cfwq-chart-spark", settings.isSpark);
		wrapper.append(item);

		//--------------------------------
		// Options & Title
		const options = ChartOptions.create({ ...settings, onZoom: chart => addZoomReset(chart, area, settings) });
		if(settings.isMultichart && RenderUtils.isTrue(settings.multicharttitle)) {
			options.plugins.title.display = true;
			options.plugins.title.text = chartData.title;
		}

		//--------------------------------
		// Details
		if(RenderUtils.isTrue(settings.details)) { addDetails(renderDef, settings, chartData, item, area); }
		if(!settings.isGantt && renderDef.options.isDetailsWindow !== true) {
			area.on("dblclick", () => showDetailsWindow(renderDef, settings));
		}

		//--------------------------------
		// Draw Chart
		new Chart(canvas[0], {
			  type: settings.type
			, data: { labels: chartData.labels, datasets: chartData.datasets }
			, options: options
			, plugins: ChartOptions.createPlugins(Chart, settings)
		});
	}
	return wrapper;
}

/**************************************************************************************************************
 * Evaluates the type of the chart and which options are possible with the libraries that are available.
 **************************************************************************************************************/
function prepareSettings(settings, addMessage) {

	//--------------------------------
	// Type
	const typeName = String(settings.charttype).trim().toLowerCase();
	if(!Object.hasOwn(CHART_TYPES, typeName)) {
		throw new Error("The chart type '"+settings.charttype+"' is not supported. Use one of: "
				+Object.keys(CHART_TYPES).filter(name => name !== "polararea").join(", "));
	}
	settings = { ...settings, type: "line", doFill: false, stepped: false, isSpark: false, isCategoryChart: false, isGantt: false, ...CHART_TYPES[typeName] };

	settings.indexAxis = RenderUtils.isTrue(settings.swapaxes) ? "y" : "x";
	settings.tooltipmode = (settings.indexAxis === "x") ? "index" : "nearest";

	if(settings.isSpark) {
		Object.assign(settings, { showaxes: false, showlegend: false, padding: "2px" });
	}else if(settings.isGantt) {
		Object.assign(settings, { xtype: "time", ytype: "category", indexAxis: "y", tooltipmode: "nearest", showlegend: false });
	}else if(settings.isCategoryChart) {
		settings.tooltipmode = "nearest";
		if(settings.legendpos === "auto") { settings.legendpos = "right"; }
	}else if(settings.type === "scatter" && !(Number(settings.pointradius) > 0)) {
		settings.pointradius = 2;
	}
	if(settings.legendpos === "auto") { settings.legendpos = "bottom"; }

	//--------------------------------
	// Arrays & Numbers
	settings.yfield = toArray(settings.yfield);
	settings.multichartby = toArray(settings.multichartby);
	settings.colors = toArray(settings.colors);
	settings.isMultichart = RenderUtils.isTrue(settings.multichart);
	settings.columns = settings.isMultichart ? Math.min(20, Math.max(1, Math.trunc(Number(settings.multichartcolumns)) || 1)) : 1;
	if(!(Number(settings.detailssize) >= 0 && Number(settings.detailssize) <= 100)) { settings.detailssize = 50; }

	settings.height = toSize(settings.height ?? "100%");
	if(settings.isMultichart && settings.height.endsWith("%") && !settings.isCategoryChart) { settings.height = "200px"; }

	//--------------------------------
	// Options that need a plugin: if it is missing, only the option is left out
	const isAvailable = (library, option) => {
		if(Libraries.get(library) !== null) { return true; }
		const { title, url } = Libraries.INFO[library];
		addMessage(RenderUtils.createMessage("WARNING", option+" needs the library "+title+", but it is not loaded. Add it to the page: "+url));
		return false;
	};

	settings.hasThresholds = Array.isArray(settings.thresholds) && settings.thresholds.length > 0 && !settings.isCategoryChart
						&& isAvailable("ChartAnnotation", "The parameter 'thresholds' of the command chart");
	settings.hasPointLabels = RenderUtils.isTrue(settings.pointlabels)
						&& isAvailable("ChartDataLabels", "The parameter 'pointlabels' of the command chart");

	// zoom is active by default, a message is only useful if somebody asked for it
	const isZoomDefault = (settings.zoom === null || settings.zoom === undefined);
	settings.hasZoom = !settings.isCategoryChart && (isZoomDefault
							? Libraries.get("ChartZoom") !== null
							: RenderUtils.isTrue(settings.zoom) && isAvailable("ChartZoom", "The parameter 'zoom' of the command chart"));

	settings.isTimeWithoutAdapter = false;
	if(settings.xtype === "time" && !settings.isCategoryChart && !isAvailable("ChartDateAdapter", "An axis with the type 'time'")) {
		settings.isTimeWithoutAdapter = true;
		settings.xtype = "linear";
	}
	return settings;
}

/**************************************************************************************************************
 * Without an adapter for dates, a linear axis with milliseconds is used.
 **************************************************************************************************************/
function convertTimes(dataset) {
	dataset.data = dataset.data
			.map(point => (point !== null && typeof point === "object") ? { ...point, x: ChartDatasets.toEpoch(point.x) } : point)
			.filter(point => point === null || point.x !== null);
}

/**************************************************************************************************************
 * Decides which datasets are drawn in which chart.
 *
 * @return array of objects: { title, labels, datasets, records }
 **************************************************************************************************************/
function createChartData(datasets, settings) {

	const collectRecords = list => [...new Set(list.flatMap(dataset => dataset.originalData))];

	//====================================================
	// Category Charts: one dataset with one value for every series
	if(settings.isCategoryChart) {
		const getValue = ({ cfwSum, cfwCount }) => {
			switch(settings.aggregation) {
				case "avg":		return (cfwCount > 0) ? cfwSum / cfwCount : 0;
				case "count":	return cfwCount;
				default:		return cfwSum;
			}
		};
		const colors = datasets.map(dataset => dataset.backgroundColor);
		const isRadar = (settings.type === "radar");
		return [{
			  title: String(settings.aggregation)
			, labels: datasets.map(dataset => dataset.label)
			, records: collectRecords(datasets)
			, datasets: [{
				  label: String(settings.aggregation)
				, data: datasets.map(getValue)
				// a radar has only one area, but a point for every value
				, backgroundColor: isRadar ? colors[0] : colors
				, borderColor: isRadar ? colors[0] : colors
				, pointBackgroundColor: colors
				, borderWidth: 1
				, hoverOffset: 5
				, fill: true
			}]
		}];
	}

	//====================================================
	// Gantt Charts
	if(settings.isGantt) {

		// every series in its own chart
		if(settings.isMultichart) {
			return datasets.map(dataset => ({
				  title: dataset.label
				, labels: dataset.data.map(() => dataset.label)
				, records: dataset.originalData
				, datasets: [dataset]
			}));
		}

		// Every series is a row. Rows with multiple bars need multiple datasets
		const barCount = datasets.reduce((max, dataset) => Math.max(max, dataset.data.length), 0);
		const colors = datasets.map(dataset => dataset.backgroundColor);
		return [{
			  title: ""
			, labels: datasets.map(dataset => dataset.label)
			, records: collectRecords(datasets)
			, datasets: Array.from({ length: barCount }, (unused, index) => ({
				  label: ""
				, data: datasets.map(dataset => dataset.data[index] ?? null)
				, backgroundColor: colors
				, borderColor: colors
				, borderWidth: 1
			}))
		}];
	}

	//====================================================
	// Regular Charts
	if(!settings.isMultichart) {
		return [{ title: "", datasets, records: collectRecords(datasets) }];
	}

	const groups = new Map();
	for(const dataset of datasets) {

		//-----------------------
		// If there is no group, every series is its own group
		const firstRecord = dataset.originalData[0] ?? {};
		const hasGroup = settings.multichartby.length > 0;
		const values = settings.multichartby.map(name => firstRecord[name]);
		const groupID = hasGroup ? JSON.stringify(values) : dataset.label;

		if(!groups.has(groupID)) {
			const title = settings.multichartby.map((name, index) => name+'="'+RenderUtils.toText(values[index] ?? "")+'"').join(" / ");
			groups.set(groupID, { title: hasGroup ? title : dataset.label, datasets: [] });
		}

		//-----------------------
		// Every chart starts with the first color
		const group = groups.get(groupID);
		if(hasGroup) {
			const colors = ChartDatasets.createColors(settings, group.datasets.length);
			dataset.backgroundColor = colors.background;
			dataset.borderColor = colors.border;
		}
		group.datasets.push(dataset);
	}
	return [...groups.values()].map(group => ({ ...group, records: collectRecords(group.datasets) }));
}

/**************************************************************************************************************
 * Adds the data of the chart below, on the left or on the right.
 **************************************************************************************************************/
function addDetails(renderDef, settings, chartData, item, area) {

	const definition = renderDef.with({
		  data: chartData.records
		, titleformat: null
		, titlefields: (renderDef.titlefields.length > 0) ? renderDef.titlefields : null
		, rendererSettings: { table: { stickyheader: true } }
	});
	const details = $("<div>").addClass("cfwq-chart-details").append(RendererRegistry.get(settings.detailsrenderer).render(definition));

	const detailsSize = Number(settings.detailssize);
	const position = String(settings.detailsposition).toLowerCase();
	const isBottom = (position !== "left" && position !== "right");

	item.toggleClass("cfwq-chart-column", isBottom);
	area.css("flex-basis", (100 - detailsSize)+"%");
	details.css("flex-basis", detailsSize+"%");

	if(position === "left") { item.prepend(details); }
	else { item.append(details); }
}

/**************************************************************************************************************
 * Adds a button to get back to the whole chart, and informs the website if zoomrefresh is true.
 **************************************************************************************************************/
function addZoomReset(chart, area, settings) {

	if(area.children(".cfwq-zoom-reset").length === 0) {
		const button = RenderUtils.createButton("Reset Zoom", () => { button.remove(); chart.resetZoom("none"); });
		// resetZoom() also completes a zoom, the button must not come back
		button.addClass("cfwq-zoom-reset");
		if(chart.isZoomedOrPanned?.() !== false) { area.append(button); }
	}

	if(RenderUtils.isTrue(settings.zoomrefresh) && chart.isZoomedOrPanned?.() !== false) {
		const { min, max } = chart.scales.x;
		chart.canvas.dispatchEvent(new CustomEvent("cfwquery:zoom", { bubbles: true, detail: { earliest: min, latest: max } }));
	}
}

/**************************************************************************************************************
 * Shows a bigger chart, a chart for every series and the data.
 **************************************************************************************************************/
function showDetailsWindow(renderDef, settings) {

	const render = (rendererName, overrides) => RendererRegistry.get(rendererName).render(renderDef.with({
		  options: { ...renderDef.options, isDetailsWindow: true }
		, rendererSettings: {
			  chart: { ...renderDef.rendererSettings.chart, showaxes: true, details: false, charttype: String(settings.charttype).toLowerCase().replace("spark", ""), ...overrides }
			, table: { stickyheader: true, verticalize: (settings.datamode === "datapoints") }
			, dataviewer: { download: true, print: true }
		}
	}));

	const content = $("<div>").append(
		  $("<h4>").text("Chart")
		, render(NAME, { height: "45vh" })
	);
	if(!settings.isCategoryChart) {
		content.append(
			  $("<h4>").text("Charts by Series")
			, render(NAME, { height: "30vh", multichart: true, multichartcolumns: 3, showlegend: true })
		);
	}
	content.append($("<h4>").text("Data"), render("dataviewer", {}));

	Overlays.showModal("Chart Details", content);
}

RendererRegistry.register(NAME, "Chart", renderChart);
