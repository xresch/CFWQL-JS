/**************************************************************************************************************
 * Tests for the commands chartfields and displayfields, which show the content of fields as charts, tiles, tables
 * and so on. The tests check what is returned, and also what is really on the page.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ALL_LIBRARIES, createPage, EVIL } from "../support/page.js";

const RECORDS = [
	  { NAME: "a", LIST: [{ T: 1000, V: 2, S: "x" }, { T: 2000, V: 5, S: "y" }], NUMBER: 7 }
	, { NAME: "b", LIST: { T: 3000, V: 4, S: "x" }, NUMBER: null }
	, { NAME: "c" }
];
const MATRIX = [
	  { NAME: "a", CLASS: "k", T: 1000, V: 1 }
	, { NAME: "a", CLASS: "k", T: 2000, V: 2 }
	, { NAME: "a", CLASS: "m", T: 1000, V: 3 }
	, { NAME: "b", CLASS: "k", T: 1000, V: 4 }
];
const STATSMATRIX = "| statsmatrix column=CLASS row=NAME records=records() ";
const LIST_FORMAT = ["list", "none", "0px", true];

const plain = value => JSON.parse(JSON.stringify(value));

/** Executes the query on a page, and returns the result and what is on the page. */
function execute(query, records = RECORDS) {
	const page = createPage(ALL_LIBRARIES);
	const result = plain(new page.CFWQuery("| source direct "+query).data(records).execute(page.target));
	const [payload] = result.payload;
	const table = page.target.querySelector("table");
	const rows = [...table?.tBodies[0].rows ?? []].map(row => [...row.cells]);
	const charts = [...page.target.querySelectorAll("canvas")].map(canvas => page.window.Chart.getChart(canvas));
	assert.deepEqual(page.errors, []);
	return { page, result, payload, records: payload?.records, formats: payload?.displaySettings.fieldFormats, rows, charts };
}

/** Texts of a table in a cell: first the header, then the rows. */
const readTable = table => [...table.querySelectorAll("tr")].map(row => [...row.cells].map(cell => cell.textContent));
const hasDisplay = cell => cell.querySelector(".cfwq-nested .cfwq-result") !== null;

for(const { command, parameters, width } of [
	  { command: "chartfields", parameters: "type=line x=T y=V", width: "150px" }
	, { command: "displayfields", parameters: "as=table", width: "100%" }
]) {
	describe(command+": which fields are formatted", () => {

		const FIELDS = {
			  "an array": "[LIST, NUMBER]"
			, "the function fields()": "fields(NAME)"
			, "fields() with metadata": "fields(meta(BY))"
		};
		for(const [name, fields] of Object.entries(FIELDS)) {
			it(name, () => {
				const { result, records, formats, rows } = execute("| meta BY=[NAME] | "+command+" fields="+fields+" "+parameters);
				assert.deepEqual(result.messages, []);
				assert.deepEqual(formats, { LIST: [["special"]], NUMBER: [["special"]] });
				assert.deepEqual(rows.map(cells => cells.map(hasDisplay)), [[false, true, true], [false, true, true], [false, false, false]]);

				assert.equal(records[0].NAME, "a");
				assert.deepEqual(records[0].LIST.queryResults.records, RECORDS[0].LIST);
				assert.deepEqual(records[1].LIST.queryResults.records, [RECORDS[1].LIST], "an object is a single record");
				assert.deepEqual(records[0].NUMBER.queryResults.records, [{ value: 7 }], "a value is a single record");
				assert.deepEqual(records[1].NUMBER.queryResults.records, [{ value: null }]);
				assert.deepEqual(records[2], { NAME: "c" }, "missing fields are not added");
			});
		}

		it("a single name, other fields are not changed", () => {
			const { records, formats, rows } = execute("| "+command+" fields=LIST "+parameters);
			assert.deepEqual(formats, { LIST: [["special"]] });
			assert.equal(records[0].NUMBER, 7);
			assert.equal(rows[0][2].textContent, "7");
		});

		it("a renamed field", () => {
			const { formats, rows } = execute("| rename LIST=OTHER | "+command+" fields=fields([NAME, NUMBER]) "+parameters);
			assert.deepEqual(formats, { OTHER: [["special"]] });
			assert.equal(rows.flat().filter(hasDisplay).length, 2);
		});

		// statsmatrix formats the columns as lists, this must not replace the content
		for(const fields of ["[k, m]", "fields(NAME)"]) {
			it("after statsmatrix with fields="+fields, () => {
				const { formats, records, rows, page } = execute(STATSMATRIX+"| "+command+" fields="+fields+" "+parameters, MATRIX);
				assert.deepEqual(formats, { NAME: [LIST_FORMAT], k: [LIST_FORMAT, ["special"]], m: [LIST_FORMAT, ["special"]] });
				assert.deepEqual(records[0].k.queryResults.records, MATRIX.slice(0, 2));
				assert.deepEqual(rows[0].map(hasDisplay), [false, true, true]);
				assert.equal(page.target.querySelectorAll("td ul").length, 0, "no list with the content of the object");
				assert.doesNotMatch(page.target.textContent, /query ?results/i);
			});
		}

		it("formats added by later commands are kept", () => {
			const { formats } = execute("| "+command+" fields=[LIST] "+parameters+" | formatfield LIST=['align', 'right']");
			assert.deepEqual(formats, { LIST: [["special"], ["align", "right"]] });
		});

		it("no records", () => {
			const { result, records } = execute("| filter NAME == 'z' | "+command+" fields=[LIST] "+parameters);
			assert.deepEqual(result.messages, []);
			assert.deepEqual(records, []);
		});
	});

	describe(command+": size and settings", () => {

		it("default size", () => {
			const { records, rows } = execute("| "+command+" fields=[LIST] "+parameters);
			assert.deepEqual([records[0].LIST.format, records[0].LIST.height, records[0].LIST.width], ["display", "100%", width]);
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["100%", width]);
			assert.ok(rows[0][1].querySelector(".cfwq-nested-auto") !== null, "has a minimal height");
		});

		it("height and width", () => {
			const { rows } = execute("| "+command+" fields=[LIST] height='70px' width='220px' "+parameters);
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["70px", "220px"]);
			assert.equal(rows[0][1].querySelector(".cfwq-nested-auto"), null);
		});

		it("the settings are only used for the cells", () => {
			const { payload, records } = execute("| "+command+" fields=[LIST] "+parameters+" | display as=panels");
			const { displaySettings } = records[0].LIST.queryResults;
			assert.equal(displaySettings.menu, false);
			assert.equal(displaySettings.as, (command === "chartfields") ? "chart" : "table");
			assert.deepEqual([payload.displaySettings.as, payload.displaySettings.x], ["panels", undefined]);
		});

		it("only parameters are allowed", () => {
			const { result } = execute("| "+command+" LIST");
			assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes(command+": Only parameters(key=value) are allowed.")), JSON.stringify(result.messages));
		});

		it("content is shown as text", () => {
			const records = [{ NAME: "a", LIST: [{ T: 1000, V: 1, [EVIL]: EVIL, S: EVIL }] }];
			const { page } = execute("| "+command+" fields=[LIST] by=S "+parameters, records);
			assert.equal(page.window.isHacked, undefined);
			assert.equal(page.target.querySelectorAll("img, script").length, 0);
		});
	});
}

describe("chartfields: charts", () => {

	it("every cell has a chart with it's own data", () => {
		const { charts } = execute("| chartfields fields=[LIST] type=bar by=[S] x=T y=V");
		assert.deepEqual(charts.map(chart => chart.config.type), ["bar", "bar"]);
		const data = charts.map(chart => plain(chart.data.datasets.map(dataset => [dataset.label, dataset.data])));
		assert.deepEqual(data, [
			  [['S="x" / V', [{ x: 1000, y: 2 }]], ['S="y" / V', [{ x: 2000, y: 5 }]]]
			, [['S="x" / V', [{ x: 3000, y: 4 }]]]
		]);
	});

	it("percentage as width gives a warning", () => {
		const { result, records } = execute("| chartfields fields=[LIST] x=T y=V width='50%'");
		assert.deepEqual(result.messages, [{ type: "WARNING", message: "chartfields: percentage values for parameter 'width' are not supported. Using 150px as default." }]);
		assert.equal(records[0].LIST.width, "150px");
	});

	it("the second name formatchart", () => {
		assert.equal(execute("| formatchart fields=[LIST] x=T y=V").charts.length, 2);
	});

	it("in other displays than tables", () => {
		for(const as of ["panels", "tiles", "cards"]) {
			assert.equal(execute("| chartfields fields=[LIST] x=T y=V | display as="+as).charts.length, 2, as);
		}
	});
});

describe("displayfields: displays", () => {

	it("a table shows the fields of the records in the cell", () => {
		const { rows } = execute("| displayfields fields=[LIST]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["T", "V", "S"], ["1000", "2", "x"], ["2000", "5", "y"]]);
		assert.deepEqual(readTable(rows[1][1].querySelector("table")), [["T", "V", "S"], ["3000", "4", "x"]]);
	});

	it("fields that are not in every record", () => {
		const { rows } = execute("| displayfields fields=[LIST]", [{ LIST: [{ A: 1 }, { A: 2, B: 3 }] }]);
		assert.deepEqual(readTable(rows[0][0].querySelector("table"))[0], ["A", "B"]);
	});

	it("visiblefields", () => {
		const { rows } = execute("| displayfields fields=[LIST] visiblefields=[S, V]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["S", "V"], ["x", "2"], ["y", "5"]]);
	});

	it("as=json", () => {
		const { rows } = execute("| displayfields fields=[LIST] as=json");
		assert.deepEqual(JSON.parse(rows[0][1].querySelector("pre").textContent), RECORDS[0].LIST);
	});

	it("as=tiles, without a menu", () => {
		const { rows } = execute("| displayfields fields=[LIST] as=tiles");
		assert.equal(rows[0][1].querySelectorAll(".cfwq-tile").length, 2);
		assert.equal(rows[0][1].querySelector(".cfwq-dataviewer-menu"), null);
	});
});

describe("chartfields and displayfields: examples of the manual", () => {

	/** Clicks on "Try it" and executes the query. */
	function executeExample(name) {
		const page = createPage(ALL_LIBRARIES);
		const queries = [];
		const element = page.CFWQuery.CFWQueryManual.createPage("COMMAND", name, query => queries.push(query))[0];
		element.querySelector(".cfwq-try").click();
		const result = plain(new page.CFWQuery(queries[0]).execute(page.target));
		assert.deepEqual(result.messages, []);
		assert.deepEqual(page.errors, []);
		assert.equal(page.target.querySelectorAll("td ul").length, 0);

		// in the order of the page
		const [{ records, detectedFields }] = result.payload;
		const cells = records.flatMap(record => detectedFields.filter(field => field !== "ITEM" && record[field] !== undefined).map(field => record[field]));
		assert.ok(cells.length > 5);
		assert.equal(page.target.querySelectorAll("td > .cfwq-nested > .cfwq-result").length, cells.length, "every cell is formatted");
		return { page, cells };
	}

	it("chartfields", () => {
		const { page, cells } = executeExample("chartfields");
		const canvases = [...page.target.querySelectorAll("canvas")];
		assert.equal(canvases.length, cells.length);
		for(const [index, canvas] of canvases.entries()) {
			const { datasets } = page.window.Chart.getChart(canvas).data;
			const { records } = cells[index].queryResults;
			assert.equal(datasets.length, new Set(records.map(record => record.WAREHOUSE+" "+record.CLASS)).size);
			assert.match(datasets[0].label, /^WAREHOUSE=".+" \/ CLASS=".+" \/ COUNT$/);
			assert.equal(datasets[0].fill, true);
			const { style } = canvas.closest(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["50px", "200px"]);
		}
	});

	it("displayfields", () => {
		const { page, cells } = executeExample("displayfields");
		const displays = [...page.target.querySelectorAll(".cfwq-nested .cfwq-tileandbar")];
		assert.equal(displays.length, cells.length);
		for(const [index, display] of displays.entries()) {
			assert.equal(display.querySelectorAll(".cfwq-statusbar > [class*=bg-cfw-]").length, cells[index].queryResults.records.length);
			assert.match(display.querySelector(".cfwq-summary").className, /bg-cfw-(gray|red|orange|yellow|limegreen|green)/);
			assert.equal(display.closest(".cfwq-nested").style.height, "100px");
		}
	});
});
