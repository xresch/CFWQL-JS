/**************************************************************************************************************
 * Tests for the command chart. jsdom cannot draw, so the tests check the data and options Chart.js gets, and
 * that Chart.js accepts them. Contains one test for every defect of the original that has not been taken over.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHART_LIBRARIES, createPage, createResult, EVIL } from "../support/page.js";

const TIME = 1700000000000;
const RECORDS = [
	  { TIME: TIME + 2000, SERVER: "a", VALUE: 3, OTHER: 30 }
	, { TIME: TIME, SERVER: "a", VALUE: 1, OTHER: 10 }
	, { TIME: TIME + 1000, SERVER: "b", VALUE: 2, OTHER: 20 }
];

/** Renders a chart and returns all charts of Chart.js. */
function render(records, settings, libraries = CHART_LIBRARIES, page = createPage(libraries)) {
	page.CFWQuery.render(page.target, createResult(records, { as: "chart", ...settings }));
	const charts = [...page.target.querySelectorAll("canvas")].map(canvas => page.window.Chart.getChart(canvas));
	const messages = [...page.target.querySelectorAll(".cfwq-message")].map(element => element.textContent);
	return { page, charts, messages, chart: charts[0] };
}
const plain = value => JSON.parse(JSON.stringify(value));
/** Chart.js draws a chart as soon as it notices that the canvas has been added to the page. */
const waitForUpdate = () => new Promise(resolve => setTimeout(resolve, 250));
const countCharts = page => Object.keys(page.window.Chart.instances).length;

/*****************************************************************************************************
 * Checks what is handed over to Chart.js for the different chart types and datamodes: the type, the
 * names of the series and the data points.
 *****************************************************************************************************/
describe("chart: types and data", () => {

	const TYPES = { line: "line", steppedline: "line", area: "line", steppedarea: "line", bar: "bar", scatter: "scatter", sparkline: "line", sparkarea: "line"
					, sparkbar: "bar", pie: "pie", doughnut: "doughnut", radar: "radar", polar: "polarArea" };

	for(const [type, expected] of Object.entries(TYPES)) {
		//================================================================
		// Renders the same records with every chart type. There has to be one series for
		// every server, without any message.
		//================================================================
		it("type="+type, () => {
			//-------------------------------------------
			// Render Chart
			const { chart, messages, page } = render(RECORDS, { type, by: "SERVER", x: "TIME", y: "VALUE" });
			assert.deepEqual(messages, []);
			assert.deepEqual(page.errors, []);
			assert.equal(chart.config.type, expected);

			//-------------------------------------------
			// Types with one value per series
			if(["pie", "doughnut", "radar", "polar"].includes(type)) {
				assert.deepEqual(plain(chart.data.datasets[0].data), [4, 2]);
				assert.deepEqual(plain(chart.data.labels), ['SERVER="a" / VALUE', 'SERVER="b" / VALUE']);
			}else {
				//-------------------------------------------
				// Types with an x- and y-axis
				assert.deepEqual(plain(chart.data.datasets.map(dataset => dataset.label)), ['SERVER="a" / VALUE', 'SERVER="b" / VALUE']);
				assert.deepEqual(plain(chart.data.datasets[0].data), [{ x: TIME, y: 1 }, { x: TIME + 2000, y: 3 }], "sorted by x");
				assert.equal(chart.data.datasets[0].stepped, type.startsWith("stepped") ? "middle" : false);
				assert.equal(chart.data.datasets[0].fill, /area|bar/.test(type));
				assert.equal(chart.options.scales.x.display, !type.startsWith("spark"));
			}
		});
	}

	//================================================================
	// Renders tasks with a start and an end. A task with multiple records has
	// multiple bars in its row, a record without a start has no bar.
	//================================================================
	it("type=gantt: every series is a row, start and end can be milliseconds or text", () => {
		//-------------------------------------------
		// Render tasks with different types of times
		const records = [{ TASK: "one", START: TIME, END: TIME + 1000 }, { TASK: "two", START: "2023-11-14T22:13:20.000Z", END: "2023-11-14T22:13:22.000Z" }
						, { TASK: "two", START: TIME + 5000, END: TIME + 6000 }, { TASK: "three", START: null, END: TIME }];
		const { chart, messages, page } = render(records, { type: "gantt", by: ["TASK"], x: "START", y: "END" });

		//-------------------------------------------
		// Check rows and bars
		assert.deepEqual(messages, []);
		assert.deepEqual(page.errors, []);
		assert.deepEqual(plain(chart.data.labels), ['TASK="one"', 'TASK="two"', 'TASK="three"']);
		assert.deepEqual(plain(chart.data.datasets.map(dataset => dataset.data)), [
			  [[TIME, TIME + 1000], [TIME, TIME + 2000], null]
			, [null, [TIME + 5000, TIME + 6000], null]]);
		assert.equal(chart.options.indexAxis, "y");

		//-------------------------------------------
		// One chart per task
		assert.equal(render(records, { type: "gantt", by: ["TASK"], x: "START", y: "END", multichart: true }).charts.length, 3);
	});

	//================================================================
	// The axis has to start and end close to the bars, and must not start in the
	// year 1970.
	//================================================================
	it("type=gantt: the time axis shows the time of the bars", () => {
		//-------------------------------------------
		// Render Chart
		const { chart } = render([{ TASK: "one", START: TIME, END: TIME + 500000 }, { TASK: "two", START: TIME + 300000, END: TIME + 900000 }]
									, { type: "gantt", by: ["TASK"], x: "START", y: "END" });

		//-------------------------------------------
		// Calculate the axes, as if the chart is visible
		chart.attached = true;
		chart.update();

		//-------------------------------------------
		// Check Axes
		assert.ok(chart.scales.x.min > TIME - 100000 && chart.scales.x.min <= TIME, "min: "+new Date(chart.scales.x.min).toISOString());
		assert.ok(chart.scales.x.max >= TIME + 900000 && chart.scales.x.max < TIME + 1000000, "max: "+new Date(chart.scales.x.max).toISOString());
		assert.deepEqual(plain(chart.scales.y.getLabels()), ['TASK="one"', 'TASK="two"']);
	});

	//================================================================
	// If x and y are not defined, the first and the last field are used. Fields for
	// the styles, like the color, do not count.
	//================================================================
	it("default for x and y are the first and the last detected field", () => {
		//-------------------------------------------
		// Result with a field for the color
		const result = createResult([{ A: 1 }, { A: 2, COLOR: "red", Z: 5 }], { as: "chart", xtype: "linear", bgstylefield: "COLOR" });
		result.payload[0].detectedFields = ["A", "Z", "COLOR"];

		//-------------------------------------------
		// Render Chart
		const page = createPage(CHART_LIBRARIES);
		page.CFWQuery.render(page.target, result);
		const chart = page.window.Chart.getChart(page.target.querySelector("canvas"));

		//-------------------------------------------
		// Check Data
		assert.deepEqual(plain(chart.data.datasets[0].data), [{ x: 1 }, { x: 2, y: 5 }]);
		assert.equal(chart.data.datasets[0].label, "Z");
	});

	//================================================================
	// Values that are null, empty or not a number must not have an effect on the
	// sum, average and count.
	//================================================================
	it("aggregation: only real numbers are counted", () => {
		const records = [null, "", true, "abc", undefined, 4, "6"].map(VALUE => ({ X: 1, VALUE }));
		for(const [aggregation, expected] of [["sum", 10], ["avg", 5], ["count", 2]]) {
			const { chart, page } = render(records, { type: "pie", x: "X", y: "VALUE", aggregation });
			assert.deepEqual(plain(chart.data.datasets[0].data), [expected]);
			assert.deepEqual(page.errors, []);
		}
		assert.deepEqual(plain(render([{ X: 1, VALUE: null }], { type: "pie", x: "X", y: "VALUE", aggregation: "avg" }).chart.data.datasets[0].data), [0]);
	});

	//================================================================
	// The fields x and y contain arrays with values. Records with the same name
	// become one series, sorted by x.
	//================================================================
	it("datamode=arrays: records with the same name are combined, aggregation works", () => {
		//-------------------------------------------
		// Line, sorted by x
		const records = [{ NAME: "a", X: [2, 1], Y: [20, 10] }, { NAME: "a", X: [3], Y: [30] }];
		assert.deepEqual(plain(render(records, { datamode: "arrays", by: ["NAME"], x: "X", y: "Y", xtype: "linear" }).chart.data.datasets[0].data)
						, [{ x: 1, y: 10 }, { x: 2, y: 20 }, { x: 3, y: 30 }]);

		//-------------------------------------------
		// Pie with the sum of the values
		assert.deepEqual(plain(render(records, { type: "pie", datamode: "arrays", by: ["NAME"], x: "X", y: "Y" }).chart.data.datasets[0].data), [60]);

		//-------------------------------------------
		// Without a field for x
		assert.deepEqual(plain(render(records, { datamode: "arrays", by: ["NAME"], y: "Y", xtype: "linear", settings: { xfield: "" } }).chart.data.datasets[0].data), [20, 10, 30]);
	});

	//================================================================
	// A record already contains all points of a series. The number of the y-fields
	// must not create additional series.
	//================================================================
	it("datamode=datapoints: one series per record, no matter how many y-fields are defined", () => {
		const records = [{ NAME: "a", datapoints: { data: { [TIME]: 1, [TIME + 1]: 2 } } }, { NAME: "b", datapoints: { data: { [TIME]: 3 } } }];
		for(const y of [undefined, "Y", ["Y", "Z"]]) {
			const { chart } = render(records, { datamode: "datapoints", by: ["NAME"], y });
			assert.deepEqual(plain(chart.data.datasets.map(dataset => dataset.label)), ['NAME="a"', 'NAME="b"']);
			assert.deepEqual(plain(chart.data.datasets[0].data), [{ x: TIME, y: 1 }, { x: TIME + 1, y: 2 }]);
		}
		assert.equal(render(records, { datamode: "datapoints", by: ["NAME"], settings: { yfield: [] } }).chart.data.datasets.length, 2);
	});

	//================================================================
	// A record already is a dataset of Chart.js. It has to work without a label, and
	// the records of the result must stay as they are.
	//================================================================
	it("datamode=datasets: without label, stepped, with multichartby, records are not changed", () => {
		//-------------------------------------------
		// Render the datasets
		const records = [{ NAME: "a", data: [{ x: 1, y: 2 }] }, { label: "B", NAME: "b", data: [{ x: 1, y: 3 }] }];
		const copy = structuredClone(records);
		const { chart, messages } = render(records, { datamode: "datasets", type: "steppedline", by: ["NAME"], xtype: "linear" });

		//-------------------------------------------
		// Check datasets and records
		assert.deepEqual(messages, []);
		assert.deepEqual(plain(chart.data.datasets.map(dataset => dataset.label)), ['NAME="a"', "B"]);
		assert.equal(chart.data.datasets[0].stepped, "middle");
		assert.deepEqual(records, copy);

		//-------------------------------------------
		// Multiple charts, and a pie
		assert.equal(render(records, { datamode: "datasets", by: ["NAME"], xtype: "linear", multichart: true, multichartby: ["NAME"] }).charts.length, 2);
		assert.deepEqual(plain(render(records, { datamode: "datasets", type: "pie" }).chart.data.datasets[0].data), [2, 3]);
	});

	//================================================================
	// Creates one chart for each series, or one chart for each group of the
	// parameter multichartby. The titles are the names of the groups.
	//================================================================
	it("multichart, with groups and titles", () => {
		const multichart = { by: ["SERVER"], x: "TIME", y: ["VALUE", "OTHER"], multichart: true, multicharttitle: true };
		assert.equal(render(RECORDS, multichart).charts.length, 4);
		const { charts } = render(RECORDS, { ...multichart, multichartby: "SERVER", multichartcolumns: 2 });
		assert.deepEqual(charts.map(chart => chart.data.datasets.length), [2, 2]);
		assert.deepEqual(charts.map(chart => chart.options.plugins.title.text), ['SERVER="a"', 'SERVER="b"']);
	});

	//================================================================
	// The parameter colors defines the colors of the series, with the names of CFW
	// or with the notation of CSS.
	//================================================================
	it("colors", () => {
		const { chart } = render(RECORDS, { by: ["SERVER"], x: "TIME", y: "VALUE", colors: ["cfw-red", "#0000ff"] });
		assert.deepEqual(plain(chart.data.datasets.map(dataset => dataset.borderColor)), ["rgba(235, 23, 23, 1)", "rgba(0, 0, 255, 1)"]);
	});

	//================================================================
	// Unknown types and datamodes, or settings that are not valid, have to show a
	// message that explains the mistake.
	//================================================================
	it("wrong settings: a clear message instead of an exception", () => {
		assert.match(render(RECORDS, { type: "bubble" }).messages[0], /chart type 'bubble' is not supported/);
		assert.match(render(RECORDS, { datamode: "x" }).messages[0], /datamode 'x' is not supported/);
		assert.match(render(RECORDS, { settings: "{" }).messages[0], /not valid JSON/);
	});
});

/*****************************************************************************************************
 * The table with the records which can be shown next to a chart, the window that opens with a double
 * click, and the cleanup of charts that are not displayed anymore.
 *****************************************************************************************************/
describe("chart: details", () => {

	//================================================================
	// The chart sorts the points and leaves out records without x. The table with
	// the details still has to show every record with its own values.
	//================================================================
	it("records without x and with unsorted x are shown next to the right values", () => {
		//-------------------------------------------
		// Render chart and details
		const records = [{ X: null, Y: 1, INFO: "no x" }, { X: 9, Y: 2, INFO: "nine" }, { X: 3, Y: 3, INFO: "three" }];
		const { page, chart } = render(records, { x: "X", y: "Y", xtype: "linear", details: true });

		//-------------------------------------------
		// Check Chart
		assert.deepEqual(plain(chart.data.datasets[0].data), [{ x: 3, y: 3 }, { x: 9, y: 2 }]);

		//-------------------------------------------
		// Check Details
		const rows = [...page.target.querySelectorAll(".cfwq-chart-details tbody tr")].map(row => [...row.children].map(cell => cell.textContent));
		assert.deepEqual(rows, [["NULL", "1", "no x"], ["9", "2", "nine"], ["3", "3", "three"]]);
	});

	//================================================================
	// If there are multiple charts, the details next to a chart only contain the
	// records of this chart.
	//================================================================
	it("multichart: every chart has only its own records", () => {
		const { page } = render(RECORDS, { by: ["SERVER"], x: "TIME", y: "VALUE", multichart: true, details: true, detailsrenderer: "json", detailsposition: "left" });
		const details = [...page.target.querySelectorAll(".cfwq-chart-details code")].map(code => JSON.parse(code.textContent).map(record => record.SERVER));
		assert.deepEqual(details, [["a", "a"], ["b"]]);
	});

	//================================================================
	// A double click opens a window with bigger charts and the records. Closing it
	// has to destroy its charts, otherwise they would need memory forever.
	//================================================================
	it("double click shows the details, charts are destroyed when the window is closed", () => {
		//-------------------------------------------
		// Render Chart
		const { page } = render(RECORDS, { by: ["SERVER"], x: "TIME", y: "VALUE" });
		assert.equal(countCharts(page), 1);

		//-------------------------------------------
		// Open the window
		page.$(".cfwq-chart-area").trigger("dblclick");
		const modal = page.document.querySelector(".cfwq-modal");
		assert.equal(modal.querySelectorAll("canvas").length, 3);
		assert.equal(modal.querySelectorAll("tbody tr").length, 3);
		assert.equal(countCharts(page), 4);

		//-------------------------------------------
		// Close the window
		modal.querySelector(".cfwq-modal-close").click();
		assert.equal(countCharts(page), 1);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Rendering another result into the same target must destroy the charts of the
	// previous result.
	//================================================================
	it("charts are destroyed when something else is rendered", () => {
		const page = createPage(CHART_LIBRARIES);
		for(let i = 0; i < 3; i++) {
			render(RECORDS, { x: "TIME", y: "VALUE" }, undefined, page);
			assert.equal(countCharts(page), 1);
		}
		page.CFWQuery.render(page.target, createResult(RECORDS));
		assert.equal(countCharts(page), 0);
	});

	//================================================================
	// Chart.js waits a moment before it reacts to a new size. If the chart is
	// replaced in this moment, there must be no error.
	//================================================================
	it("a chart can be replaced shortly after its size has changed", async () => {
		//-------------------------------------------
		// Render Chart
		const beforeLoad = window => { window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; };
		const { chart, page } = render(RECORDS, { x: "TIME", y: "VALUE" }, undefined, createPage(CHART_LIBRARIES, { beforeLoad }));
		await waitForUpdate();
		assert.equal(chart.attached, true);

		//-------------------------------------------
		// Change the size and replace the chart
		// Chart.js waits a moment before it updates the chart
		chart.resize(300, 200);
		page.CFWQuery.render(page.target, createResult(RECORDS));
		assert.equal(chart.canvas, null);

		//-------------------------------------------
		// Wait for the late update of Chart.js
		await waitForUpdate();
		assert.deepEqual(page.errors, []);
	});
});

/*****************************************************************************************************
 * The names of the series, titles and tooltips contain data. They have to be shown as text, so that
 * nobody can add a script to the page.
 *****************************************************************************************************/
describe("chart: labels are never used as HTML", () => {

	//================================================================
	// Uses HTML with a script as name, title and color. The tooltip must show it as
	// text, and has to disappear together with the chart.
	//================================================================
	it("tooltip and title", () => {
		//-------------------------------------------
		// Show the tooltip with dangerous texts
		const { chart, page } = render([{ X: 1, Y: 2, NAME: EVIL }], { by: ["NAME"], x: "X", y: "Y", xtype: "linear", ylabel: EVIL, multichart: true, multicharttitle: true });
		chart.options.plugins.tooltip.external({ chart, tooltip: {
			  opacity: 1, title: [EVIL], caretX: 1, caretY: 1
			, dataPoints: [{ dataset: { label: EVIL }, parsed: { x: 1, y: 2500 }, raw: { x: 1, y: 2500 } }]
			, labelColors: [{ backgroundColor: 'red"><img src=x>', borderColor: "blue" }]
		} });

		//-------------------------------------------
		// Check that everything is text
		const tooltip = page.document.getElementById("cfwq-chart-tooltip");
		assert.equal(tooltip.textContent, EVIL+EVIL+": 2.5K");
		assert.equal(page.document.querySelectorAll("img, body script").length, 0);
		assert.equal(page.window.isHacked, undefined);

		//-------------------------------------------
		// Remove the chart
		// disappears together with the chart
		page.CFWQuery.render(page.target, createResult([]));
		assert.equal(page.document.getElementById("cfwq-chart-tooltip"), null);
	});

	//================================================================
	// Every chart type has another structure for its values. The tooltip has to show
	// the right value for all of them, and a dash for null.
	//================================================================
	it("tooltip of pie, gantt and values that are null", () => {
		//-------------------------------------------
		// Prepare a function that shows a tooltip
		const { chart, page } = render(RECORDS, { x: "TIME", y: "VALUE" });
		const show = point => {
			chart.options.plugins.tooltip.external({ chart, tooltip: { opacity: 1, title: [], caretX: 0, caretY: 0, dataPoints: [{ dataset: { label: "L" }, ...point }], labelColors: [] } });
			return page.document.getElementById("cfwq-chart-tooltip").textContent;
		};

		//-------------------------------------------
		// Check the text of the tooltips
		assert.equal(show({ parsed: 7, raw: 7 }), "L: 7.0");
		assert.equal(show({ parsed: { r: 8 }, raw: 8 }), "L: 8.0");
		assert.equal(show({ parsed: { x: 1, y: null }, raw: {} }), "L: -");
		assert.match(show({ parsed: {}, raw: [TIME, TIME + 60000] }), /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d to \d{4}-/);
	});
});

/*****************************************************************************************************
 * Charts need Chart.js and some plugins, which are loaded by the website. Checks what happens if one
 * is missing, and how they are used.
 *****************************************************************************************************/
describe("chart: libraries", () => {

	const without = name => CHART_LIBRARIES.filter(library => library !== name);
	const settings = { x: "TIME", y: "VALUE" };

	//================================================================
	// Without Chart.js there is nothing to draw. A message has to say which library
	// is missing.
	//================================================================
	it("without Chart.js: message instead of the chart", () => {
		const page = createPage(["jQuery"]);
		page.CFWQuery.render(page.target, createResult(RECORDS, { as: "chart" }));
		assert.match(page.target.textContent, /Displaying charts needs the library Chart\.js 4, but it is not loaded/);
	});

	//================================================================
	// If a plugin is missing, the chart is still shown, only without the option that
	// needs the plugin. The message only appears if the option is used.
	//================================================================
	it("without a plugin: only the option is left out", () => {
		for(const [library, option, title] of [["ChartAnnotation", { thresholds: [[1, 2, "red"]] }, "chartjs-plugin-annotation"]
						, ["ChartDataLabels", { pointlabels: true }, "chartjs-plugin-datalabels"], ["ChartZoom", { zoom: true }, "chartjs-plugin-zoom"]]) {

			//-------------------------------------------
			// Plugin is missing, the option is used
			const missing = render(RECORDS, { ...settings, ...option }, without(library));
			assert.equal(missing.charts.length, 1, library);
			assert.equal(missing.messages.length, 1);
			assert.ok(missing.messages[0].includes(title+", but it is not loaded"));
			assert.deepEqual(missing.page.errors, []);

			//-------------------------------------------
			// No message if not used or if available
			assert.deepEqual(render(RECORDS, settings, without(library)).messages, [], "no message if the option is not used");
			assert.deepEqual(render(RECORDS, { ...settings, ...option }).messages, []);
		}
	});

	//================================================================
	// Chart.js cannot show times without an adapter. In this case the axis shows
	// milliseconds, and there is a message.
	//================================================================
	it("without the date adapter: axis with milliseconds", () => {
		const { chart, messages, page } = render([{ TIME: "2024-01-01T00:00:00Z", VALUE: 1 }, { TIME: TIME, VALUE: 2 }], settings, without("ChartDateAdapter"));
		assert.match(messages[0], /chartjs-adapter-moment, but it is not loaded/);
		assert.equal(chart.options.scales.x.type, "linear");
		assert.deepEqual(plain(chart.data.datasets[0].data), [{ x: TIME, y: 2 }, { x: 1704067200000, y: 1 }]);
		assert.deepEqual(page.errors, []);
	});

	//================================================================
	// Uses the annotation plugin like it is done with a bundler: it is not a global
	// variable, but handed over with setLibraries().
	//================================================================
	it("thresholds are visible, also if the libraries are set with setLibraries()", async () => {
		//-------------------------------------------
		// Prepare a page without the global plugin
		const page = createPage(CHART_LIBRARIES);

		// like with a bundler: no global variable, and the plugin is not registered
		const { Chart } = page.window;
		const plugin = page.window["chartjs-plugin-annotation"];
		Chart.unregister(plugin);
		delete page.window["chartjs-plugin-annotation"];
		assert.throws(() => Chart.registry.getPlugin("annotation"));
		page.CFWQuery.setLibraries({ ChartAnnotation: plugin });

		//-------------------------------------------
		// Render a chart with thresholds
		const { chart, messages } = render(RECORDS, { ...settings, thresholds: [[1, 2, "cfw-red", "Limit"], null, [5]] }, undefined, page);
		assert.deepEqual(messages, []);

		//-------------------------------------------
		// Check that the thresholds are visible
		await waitForUpdate();
		const annotations = plugin.getAnnotations(chart);
		assert.equal(annotations.length, 2);
		for(const annotation of annotations) { assert.equal(annotation.options.display, true); }
	});

	//================================================================
	// A typing mistake in the name of a library throws an exception with the
	// possible names.
	//================================================================
	it("unknown names in setLibraries()", () => {
		assert.throws(() => createPage([]).CFWQuery.setLibraries({ jquery: {} }), /Unknown library 'jquery'\. Possible names: jQuery,/);
	});

	//================================================================
	// Chart.js can ask for drawing before it has calculated the layout. The
	// annotation plugin would throw an error, so this drawing has to be skipped.
	//================================================================
	it("nothing is drawn before the layout is ready, the annotation plugin would throw an error", async () => {
		//-------------------------------------------
		// Render Chart
		// not available in jsdom
		const beforeLoad = window => { window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }; };
		const { chart, page } = render(RECORDS, settings, undefined, createPage(CHART_LIBRARIES, { beforeLoad }));
		await waitForUpdate();
		assert.deepEqual(page.errors, []);
		assert.ok(chart.chartArea !== undefined);

		//-------------------------------------------
		// Draw without and with a layout
		// the size of the page never changes in jsdom, so do the same as Chart.js if it changes
		const layout = chart.chartArea;
		let count = 0;
		chart.draw = () => { count++; };
		chart.chartArea = undefined;
		chart.render();
		assert.equal(count, 0);
		chart.chartArea = layout;
		chart.render();
		assert.equal(count, 1);
	});

	//================================================================
	// The website may have its own charts. The default settings of Chart.js must be
	// the same before and after rendering.
	//================================================================
	it("options of other charts are not changed", () => {
		const page = createPage(CHART_LIBRARIES);
		const before = JSON.stringify(page.window.Chart.defaults.plugins.legend)+page.window.Chart.defaults.color;
		render(RECORDS, { ...settings, pointlabels: true }, undefined, page);
		assert.equal(JSON.stringify(page.window.Chart.defaults.plugins.legend)+page.window.Chart.defaults.color, before);
	});

	//================================================================
	// With zoomrefresh=true, the visible time frame is sent to the website as an
	// event as soon as the user zooms into the chart.
	//================================================================
	it("zoomrefresh informs the website", async () => {
		//-------------------------------------------
		// Render a chart and listen to the event
		const { chart, page } = render(RECORDS, { ...settings, zoomrefresh: true });
		await waitForUpdate();
		const events = [];
		page.document.addEventListener("cfwquery:zoom", event => events.push(event.detail));

		//-------------------------------------------
		// Zoom
		chart.isZoomedOrPanned = () => true;
		chart.options.plugins.zoom.zoom.onZoomComplete({ chart });

		//-------------------------------------------
		// Check the event and the button to reset the zoom
		assert.equal(events.length, 1);
		assert.equal(typeof events[0].earliest, "number");
		assert.equal(page.target.querySelector(".cfwq-zoom-reset").textContent, "Reset Zoom");
	});
});
