/**************************************************************************************************************
 * Converts the records of a query into the datasets of Chart.js.
 *
 * The parameter datamode of the command chart defines what a record contains:
 *
 *   groupbytitle   One record is one point. Records with the same values in the fields of the parameter 'by'
 *                  are one series.
 *                    { SERVER: "a", TIME: 1637842147000, VALUE: 45.7 }
 *
 *   arrays         One record is one series, the fields x and y contain arrays.
 *                    { SERVER: "a", TIMES: [1637842115000, 1637842130000], VALUES: [45.7, 56.3] }
 *
 *   datapoints     One record is one series, the field 'datapoints' contains x and y.
 *                    { SERVER: "a", datapoints: { data: { "2023-11-16": 51, "2023-11-17": 50 } } }
 *
 *   datasets       One record is a dataset as it is used by Chart.js.
 *                    { label: "a", data: [ {x: 1637842115000, y: 45.7}, {x: 1637842130000, y: 56.3} ] }
 *
 * Every method returns an array of datasets.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWColors } from "../CFWColors.js";
import { RenderUtils } from "../RenderUtils.js";

export class ChartDatasets {

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static create(renderDef, settings) {
		if(settings.isGantt) { return ChartDatasets.fromGantt(renderDef, settings); }

		switch(String(settings.datamode).toLowerCase()) {
			case "groupbytitle":	return ChartDatasets.fromRecords(renderDef, settings);
			case "arrays":			return ChartDatasets.fromArrays(renderDef, settings);
			case "datapoints":		return ChartDatasets.fromDatapoints(renderDef, settings);
			case "datasets":		return ChartDatasets.fromDatasets(renderDef, settings);
			default:
				throw new Error("The datamode '"+settings.datamode+"' is not supported. Use one of: groupbytitle, arrays, datapoints, datasets");
		}
	}

	/******************************************************************************************************
	 * Returns the colors for a series: random shades of a hue that depends on the index, or the ones that
	 * have been defined with the parameter 'colors'.
	 ******************************************************************************************************/
	static createColors(settings, index) {
		if(settings.colors.length === 0) {
			const border = CFWColors.randomSL(195 + index * 31, 65, 100, 55, 70);
			return { border, background: CFWColors.colorToRGBA(border, 0.65) };
		}
		const color = settings.colors[index % settings.colors.length];
		return { border: CFWColors.colorToRGBA(color, 1), background: CFWColors.colorToRGBA(color, 0.8) };
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static createDataset(settings, label, index) {
		const colors = ChartDatasets.createColors(settings, index);
		return {
			  label: label
			, data: []
			// the records of this series, used for the details
			, originalData: []
			, backgroundColor: colors.background
			, borderColor: colors.border
			, borderWidth: 1
			, fill: settings.doFill
			, spanGaps: RenderUtils.isTrue(settings.spangaps)
			, stepped: settings.stepped
			, tension: Number(settings.tension) || 0
			// for pie, doughnut, radar and polar
			, cfwSum: 0
			, cfwCount: 0
		};
	}

	/******************************************************************************************************
	 * Adds a point and updates the values used by the aggregation.
	 ******************************************************************************************************/
	static addPoint(dataset, x, y, hasX) {
		if(!hasX) { dataset.data.push(y); }
		else if(x !== null && x !== undefined) { dataset.data.push({ x, y }); }

		ChartDatasets.addToAggregation(dataset, y);
	}

	/******************************************************************************************************
	 * Only real numbers are counted: null, empty strings, booleans and texts are ignored.
	 ******************************************************************************************************/
	static addToAggregation(dataset, value) {
		const isNumeric = (typeof value === "number") || (typeof value === "string" && value.trim() !== "");
		if(!isNumeric || !Number.isFinite(Number(value))) { return; }
		dataset.cfwSum += Number(value);
		dataset.cfwCount++;
	}

	/******************************************************************************************************
	 * Calls a function for every combination of y-field and record, with the dataset it belongs to.
	 *
	 * originalData contains every record once, also the ones that are not drawn because x is null, and is not
	 * sorted. Never use the index of a point to find its record.
	 ******************************************************************************************************/
	static forEachSeries(renderDef, settings, addValues
			, createLabel = (title, yfield) => (title === "") ? yfield : title+" / "+yfield) {

		const datasets = new Map();
		for(const yfield of settings.yfield) {
			for(const record of renderDef.data) {
				const label = createLabel(renderDef.getTitleString(record), yfield);

				if(!datasets.has(label)) { datasets.set(label, ChartDatasets.createDataset(settings, label, datasets.size)); }

				const dataset = datasets.get(label);
				dataset.originalData.push(record);
				addValues(dataset, record, yfield);
			}
		}
		return [...datasets.values()];
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static fromRecords(renderDef, settings) {
		const hasX = !RenderUtils.isNullOrEmpty(settings.xfield);
		return ChartDatasets.forEachSeries(renderDef, settings, (dataset, record, yfield) => {
			ChartDatasets.addPoint(dataset, record[settings.xfield], record[yfield], hasX);
		});
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static fromArrays(renderDef, settings) {
		const hasX = !RenderUtils.isNullOrEmpty(settings.xfield);
		return ChartDatasets.forEachSeries(renderDef, settings, (dataset, record, yfield) => {
			const yValues = Array.isArray(record[yfield]) ? record[yfield] : [];
			const xValues = Array.isArray(record[settings.xfield]) ? record[settings.xfield] : [];

			const count = hasX ? xValues.length : yValues.length;
			for(let i = 0; i < count; i++) { ChartDatasets.addPoint(dataset, xValues[i], yValues[i], hasX); }
		});
	}

	/******************************************************************************************************
	 *
	 ******************************************************************************************************/
	static fromDatapoints(renderDef, settings) {

		// The y-field is not used by this mode: exactly one series, no matter how many fields are defined
		const once = { ...settings, yfield: ["datapoints"] };

		return ChartDatasets.forEachSeries(renderDef, once, (dataset, record) => {
			for(const [x, y] of Object.entries(record.datapoints?.data ?? {})) {
				// names of members are always strings, times in milliseconds have to be numbers
				ChartDatasets.addPoint(dataset, /^-?\d{11,}$/.test(x) ? Number(x) : x, y, true);
			}
		}, title => (title === "") ? "datapoints" : title);
	}

	/******************************************************************************************************
	 * The datasets are copied, so that the records of the result are not changed.
	 ******************************************************************************************************/
	static fromDatasets(renderDef, settings) {
		return renderDef.data.map((record, index) => {

			const label = RenderUtils.isNullOrEmpty(record.label) ? renderDef.getTitleString(record) : String(record.label);
			const dataset = ChartDatasets.createDataset(settings, label, index);

			for(const name of ["backgroundColor", "borderColor", "borderWidth"]) {
				if(!RenderUtils.isNullOrEmpty(record[name])) { dataset[name] = record[name]; }
			}
			dataset.data = Array.isArray(record.data) ? [...record.data] : [];
			dataset.originalData = Array.isArray(record.originalData) ? record.originalData : [record];

			for(const point of dataset.data) {
				const isPoint = (point !== null && typeof point === "object");
				ChartDatasets.addToAggregation(dataset, isPoint ? point.y : point);
			}
			return dataset;
		});
	}

	/******************************************************************************************************
	 * Every value is an array with start and end in milliseconds, or null if one of them is not a time.
	 ******************************************************************************************************/
	static fromGantt(renderDef, settings) {
		const datasets = new Map();
		for(const yfield of settings.yfield) {
			for(const record of renderDef.data) {

				const title = renderDef.getTitleString(record);
				const label = (settings.yfield.length > 1) ? title+" / "+yfield : title;
				if(!datasets.has(label)) { datasets.set(label, ChartDatasets.createDataset(settings, label, datasets.size)); }

				const start = ChartDatasets.toEpoch(record[settings.xfield]);
				const end = ChartDatasets.toEpoch(record[yfield]);

				const dataset = datasets.get(label);
				dataset.originalData.push(record);
				dataset.data.push((start === null || end === null) ? null : [start, end]);
			}
		}
		return [...datasets.values()];
	}

	/******************************************************************************************************
	 * Converts milliseconds or a text like "2024-01-31 12:00:00" to milliseconds, null if it is not a time.
	 ******************************************************************************************************/
	static toEpoch(value) {
		if(typeof value === "number") { return Number.isFinite(value) ? value : null; }
		if(typeof value !== "string" || value.trim() === "") { return null; }

		const millis = Number.isNaN(Number(value)) ? new Date(value).getTime() : Number(value);
		return Number.isNaN(millis) ? null : millis;
	}

	/******************************************************************************************************
	 * Sorts the points by x, otherwise lines would go back and forth. Points without x keep their order.
	 ******************************************************************************************************/
	static sortByX(data) {
		if(data.some(point => point === null || typeof point !== "object" || point.x === undefined)) { return data; }
		return [...data].sort((a, b) => (a.x < b.x) ? -1 : (a.x > b.x) ? 1 : 0);
	}
}
