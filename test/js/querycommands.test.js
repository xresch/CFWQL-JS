/**************************************************************************************************************
 * Tests for the commands. Tests for the display of the results are in the files rendering, charts and formats.
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";
import { ALL_LIBRARIES, CHART_LIBRARIES, createPage, EVIL } from "../support/page.js";
import { getRecords, PEOPLE } from "../support/queries.js";

//#############################################################################################################
// Commands bollbands, crates and execute
//#############################################################################################################
describe("bollbands", () => {

	it("bollbands has the documented defaults", () => {
		const records = getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V");
		assert.match(CFWQuery.CFWQueryManual.getPageHTML("COMMAND", "bollbands"), /Default: 20/);
		assert.deepEqual(records, getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V period=20"));
		assert.ok(records[24]["boll-lower"] < records[24]["boll-movavg"] && records[24]["boll-movavg"] < records[24]["boll-upper"], JSON.stringify(records[24]));
	});
});

describe("crates", () => {

	it("a step that would never end: message", () => {
		const crates = new CFWQuery("| source random records=2 | crates by=FIRSTNAME type=alpha step=0.5").execute();
		assert.ok(crates.messages.some(({ message }) => /has to be 1 or greater/.test(message)));
	});

	it("crates: type alpha with step 0 uses the default of 10", () => {
		const query = step => new CFWQuery("| source direct | crates by=FIRSTNAME type=alpha step="+step).data(PEOPLE);
		assert.deepEqual(getRecords(query(0)), getRecords(query(10)));
	});
});

describe("execute (command)", () => {

	it("command execute: the functions are executed once, the command ends by itself", () => {
		for(const count of [0, 1, 500]) {
			const result = new CFWQuery("| globals n=0 | source empty records="+count+" | execute globals('n', globals('n')+1) | set A=1 ; | source empty | set N=globals('n')").execute();
			assert.deepEqual(result.messages, [], count+" records");
			assert.equal(result.payload[0].records.length, count);
			assert.equal(result.payload[1].records[0].N, 1);
		}
	});
});

//#############################################################################################################
// Command chart
//#############################################################################################################
describe("chart", () => {

	const TIME = 1700000000000;

	it("works with a real query", () => {
		const page = createPage(CHART_LIBRARIES);
		const result = new page.CFWQuery("| source random records=50 | chart by=[LOCATION] type=bar x=TIME y=VALUE stacked=true ymax=200 legendpos=top").execute(page.target);
		assert.equal(result.success, true);
		const chart = page.window.Chart.getChart(page.target.querySelector("canvas"));
		assert.equal(chart.options.scales.y.stacked, true);
		assert.equal(chart.options.scales.y.suggestedMax, 200);
		assert.equal(chart.options.plugins.legend.position, "top");
		assert.equal(page.target.querySelectorAll(".cfwq-message").length, 0);
	});

	it("ymin=null: the y-axis adapts to the values, by default it starts at 0", () => {
		const page = createPage(CHART_LIBRARIES);
		const data = [980, 1010, 995].map((VALUE, index) => ({ TIME: TIME + index*1000, VALUE }));
		const getMin = parameters => {
			new page.CFWQuery("| source direct | chart x=TIME y=VALUE "+parameters).data(data).execute(page.target);
			const chart = page.window.Chart.getChart(page.target.querySelector("canvas"));
			chart.attached = true;
			chart.update();
			return chart.scales.y.min;
		};
		assert.equal(getMin(""), 0);
		assert.equal(getMin("ymin=0"), 0);
		assert.ok(getMin("ymin=-500") <= -500);
		for(const parameters of ["ymin=null", "ymin=null type=area", "settings={ymin: null}"]) {
			const min = getMin(parameters);
			assert.ok(min > 0 && min <= 980, parameters+": "+min);
		}
	});
});

//#############################################################################################################
// Commands chartfields and displayfields: show the content of fields as charts, tiles, tables and so on. The tests
// check what is returned, and also what is really on the page.
//#############################################################################################################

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
function executeOnPage(query, records = RECORDS) {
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
				const { result, records, formats, rows } = executeOnPage("| meta BY=[NAME] | "+command+" fields="+fields+" "+parameters);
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
			const { records, formats, rows } = executeOnPage("| "+command+" fields=LIST "+parameters);
			assert.deepEqual(formats, { LIST: [["special"]] });
			assert.equal(records[0].NUMBER, 7);
			assert.equal(rows[0][2].textContent, "7");
		});

		it("a renamed field", () => {
			const { formats, rows } = executeOnPage("| rename LIST=OTHER | "+command+" fields=fields([NAME, NUMBER]) "+parameters);
			assert.deepEqual(formats, { OTHER: [["special"]] });
			assert.equal(rows.flat().filter(hasDisplay).length, 2);
		});

		// statsmatrix formats the columns as lists, this must not replace the content
		for(const fields of ["[k, m]", "fields(NAME)"]) {
			it("after statsmatrix with fields="+fields, () => {
				const { formats, records, rows, page } = executeOnPage(STATSMATRIX+"| "+command+" fields="+fields+" "+parameters, MATRIX);
				assert.deepEqual(formats, { NAME: [LIST_FORMAT], k: [LIST_FORMAT, ["special"]], m: [LIST_FORMAT, ["special"]] });
				assert.deepEqual(records[0].k.queryResults.records, MATRIX.slice(0, 2));
				assert.deepEqual(rows[0].map(hasDisplay), [false, true, true]);
				assert.equal(page.target.querySelectorAll("td ul").length, 0, "no list with the content of the object");
				assert.doesNotMatch(page.target.textContent, /query ?results/i);
			});
		}

		it("formats added by later commands are kept", () => {
			const { formats } = executeOnPage("| "+command+" fields=[LIST] "+parameters+" | formatfield LIST=['align', 'right']");
			assert.deepEqual(formats, { LIST: [["special"], ["align", "right"]] });
		});

		it("no records", () => {
			const { result, records } = executeOnPage("| filter NAME == 'z' | "+command+" fields=[LIST] "+parameters);
			assert.deepEqual(result.messages, []);
			assert.deepEqual(records, []);
		});
	});

	describe(command+": size and settings", () => {

		it("default size", () => {
			const { records, rows } = executeOnPage("| "+command+" fields=[LIST] "+parameters);
			assert.deepEqual([records[0].LIST.format, records[0].LIST.height, records[0].LIST.width], ["display", "100%", width]);
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["100%", width]);
			assert.ok(rows[0][1].querySelector(".cfwq-nested-auto") !== null, "has a minimal height");
		});

		it("height and width", () => {
			const { rows } = executeOnPage("| "+command+" fields=[LIST] height='70px' width='220px' "+parameters);
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["70px", "220px"]);
			assert.equal(rows[0][1].querySelector(".cfwq-nested-auto"), null);
		});

		it("the settings are only used for the cells", () => {
			const { payload, records } = executeOnPage("| "+command+" fields=[LIST] "+parameters+" | display as=panels");
			const { displaySettings } = records[0].LIST.queryResults;
			assert.equal(displaySettings.menu, false);
			assert.equal(displaySettings.as, (command === "chartfields") ? "chart" : "table");
			assert.deepEqual([payload.displaySettings.as, payload.displaySettings.x], ["panels", undefined]);
		});

		it("only parameters are allowed", () => {
			const { result } = executeOnPage("| "+command+" LIST");
			assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes(command+": Only parameters(key=value) are allowed.")), JSON.stringify(result.messages));
		});

		it("content is shown as text", () => {
			const records = [{ NAME: "a", LIST: [{ T: 1000, V: 1, [EVIL]: EVIL, S: EVIL }] }];
			const { page } = executeOnPage("| "+command+" fields=[LIST] by=S "+parameters, records);
			assert.equal(page.window.isHacked, undefined);
			assert.equal(page.target.querySelectorAll("img, script").length, 0);
		});
	});
}

describe("chartfields: charts", () => {

	it("every cell has a chart with it's own data", () => {
		const { charts } = executeOnPage("| chartfields fields=[LIST] type=bar by=[S] x=T y=V");
		assert.deepEqual(charts.map(chart => chart.config.type), ["bar", "bar"]);
		const data = charts.map(chart => plain(chart.data.datasets.map(dataset => [dataset.label, dataset.data])));
		assert.deepEqual(data, [
			  [['S="x" / V', [{ x: 1000, y: 2 }]], ['S="y" / V', [{ x: 2000, y: 5 }]]]
			, [['S="x" / V', [{ x: 3000, y: 4 }]]]
		]);
	});

	it("percentage as width gives a warning", () => {
		const { result, records } = executeOnPage("| chartfields fields=[LIST] x=T y=V width='50%'");
		assert.deepEqual(result.messages, [{ type: "WARNING", message: "chartfields: percentage values for parameter 'width' are not supported. Using 150px as default." }]);
		assert.equal(records[0].LIST.width, "150px");
	});

	it("the second name formatchart", () => {
		assert.equal(executeOnPage("| formatchart fields=[LIST] x=T y=V").charts.length, 2);
	});

	it("in other displays than tables", () => {
		for(const as of ["panels", "tiles", "cards"]) {
			assert.equal(executeOnPage("| chartfields fields=[LIST] x=T y=V | display as="+as).charts.length, 2, as);
		}
	});
});

describe("displayfields: displays", () => {

	it("a table shows the fields of the records in the cell", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["T", "V", "S"], ["1000", "2", "x"], ["2000", "5", "y"]]);
		assert.deepEqual(readTable(rows[1][1].querySelector("table")), [["T", "V", "S"], ["3000", "4", "x"]]);
	});

	it("fields that are not in every record", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST]", [{ LIST: [{ A: 1 }, { A: 2, B: 3 }] }]);
		assert.deepEqual(readTable(rows[0][0].querySelector("table"))[0], ["A", "B"]);
	});

	it("visiblefields", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] visiblefields=[S, V]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["S", "V"], ["x", "2"], ["y", "5"]]);
	});

	it("as=json", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] as=json");
		assert.deepEqual(JSON.parse(rows[0][1].querySelector("pre").textContent), RECORDS[0].LIST);
	});

	it("as=tiles, without a menu", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] as=tiles");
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

//#############################################################################################################
// Command formatquery
//#############################################################################################################
describe("formatquery", () => {

	it("the default label of a button of formatquery is '+'", async () => {
		const getButtons = parameters => {
			const page = createPage();
			const query = "| source empty records=2 | set NAME='x' | formatquery "+parameters+" query=`| source empty records=1 | set ANSWER=42`";
			const result = new page.CFWQuery(query).execute(page.target);
			assert.equal(result.messages.length, 0);
			assert.deepEqual(page.errors, []);
			const buttons = [...page.target.querySelectorAll("tbody button")];
			assert.equal(buttons.length, 2);
			return { page, buttons, record: result.payload[0].records[0] };
		};

		// default
		const { page, buttons, record } = getButtons("");
		assert.equal(record.More.label, "+");
		for(const button of buttons) {
			assert.equal(button.textContent, "+");
			assert.equal(button.getAttribute("aria-label"), "Details");
		}
		buttons[0].click();
		await new Promise(resolve => setTimeout(resolve, 150));
		assert.match(page.document.querySelector(".cfwq-modal .cfwq-editor-results").textContent, /42/);

		// never an empty button
		assert.equal(getButtons("label=''").buttons[0].textContent, "+");

		// own labels replace the default
		const [withLabel] = getButtons("label='Show '+NAME").buttons;
		assert.equal(withLabel.textContent, "Show x");
		assert.equal(withLabel.getAttribute("aria-label"), null);
	});
});

//#############################################################################################################
// Commands mimic and stored
//#############################################################################################################
describe("mimic", () => {

	it("mimic without an earlier result", () => {
		assert.match(new CFWQuery("| mimic").execute().messages[0].message, /no earlier result/);
		assert.match(new CFWQuery("| source empty; | mimic name='unknown'").execute().messages[0].message, /'unknown'/);
	});

	it("mimic executes the previous query again", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records, PEOPLE.slice(0, 2));
		assert.deepEqual(result.payload[1].records, PEOPLE.slice(0, 2));
	});

	it("mimic of a query that only has the command mimic: there is nothing left to execute", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic ; | mimic").data(PEOPLE).execute();
		assert.equal(result.success, true);
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 2, 0]);
	});

	it("mimic removes the last command", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic remove=['top']").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 5]);
	});

	it("mimic with another keep: only the kept columns are displayed", () => {
		const page = createPage();
		const result = new page.CFWQuery(`| globals multidisplay=3 # display 3 results in one row
| metadata
	name="test" # set name of this query
	custom=["A","B","C"] # a custom parameter
| source random records = 15
| set CUSTOM = randomFrom(meta(custom)) # use custom parameter
| keep TIME, LOCATION, CUSTOM
; # Begin of Second Query
| metadata
	custom=["X","Y","Z"] # set metadata for this query
| mimic name="test" remove=[metadata, keep]  # select query "test" and remove commands "metadata" and "keep"
| keep CUSTOM, VALUE # define keep for this query`).execute(page.target);

		assert.equal(result.messages.length, 0);
		const [first, second] = JSON.parse(JSON.stringify(result.payload));
		assert.deepEqual(first.detectedFields, ["TIME", "LOCATION", "CUSTOM"]);
		assert.deepEqual(second.detectedFields, ["CUSTOM", "VALUE"]);
		assert.equal(second.records.length, 15);
		for(const record of first.records) { assert.match(record.CUSTOM, /^[ABC]$/); }
		for(const record of second.records) {
			assert.deepEqual(Object.keys(record), ["CUSTOM", "VALUE"]);
			assert.match(record.CUSTOM, /^[XYZ]$/);
		}

		const tables = [...page.target.querySelectorAll("table")].map(table => [...table.querySelectorAll("thead th")].map(cell => cell.textContent));
		assert.deepEqual(tables, [["TIME", "LOCATION", "CUSTOM"], ["CUSTOM", "VALUE"]]);
		assert.doesNotMatch(page.target.textContent, /undefined/);
	});
});

describe("stored", () => {

	afterEach(() => CFWQuery.setHooks({ storedQuery: null }));

	it("stored queries, with parameters", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 7) ? "| paramdefaults n=1 | source random records=param(n)" : null });
		assert.equal(getRecords("| stored query={id: 7, name: 'x'}").length, 1);
		assert.equal(getRecords("| stored query=7 params={n: 4}").length, 4);
	});

	it("stored queries: the parameters are only for the stored query", () => {
		CFWQuery.setHooks({ storedQuery: () => "| paramdefaults other='default' | set INNER=param(n) OTHER=param(other) OUTER=param(x)" });
		const query = new CFWQuery("| source empty | set BEFORE=param(n) | stored query=1 params={n: 'inner'} | set AFTER=param(n) LEAKED=param(other)")
				.param("n", "outer").param("x", "visible");
		assert.deepEqual(getRecords(query), [{ BEFORE: "outer", INNER: "inner", OTHER: "default", OUTER: "visible", AFTER: "outer", LEAKED: null }]);
	});

	it("stored queries: an ID that does not exist", () => {
		CFWQuery.setHooks({ storedQuery: () => null });
		const result = new CFWQuery("| source empty | stored query=99").execute();
		assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && /ID '99' could not be found/.test(message)), JSON.stringify(result.messages));
	});

	it("stored queries: remove the only or the last command", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 1) ? "| source random records=5" : "| source random records=5 | top 2" });
		assert.deepEqual(getRecords("| source empty | set A=1 | stored query=1 remove=['source']"), [{ A: 1 }]);
		assert.equal(getRecords("| stored query=2").length, 2);
		assert.equal(getRecords("| stored query=2 remove=['top']").length, 5);
		assert.equal(getRecords("| stored query=2 remove=['top', 'source']").length, 0);
	});
});

//#############################################################################################################
// Command parsecsv
//#############################################################################################################
describe("parsecsv", () => {

	const parse = (rows, parameters = "X") => getRecords(new CFWQuery("| source direct | parsecsv "+parameters).data(rows.map(row => (typeof row === "string") ? { X: row } : row)));

	it("the examples of the manual have the expected results", () => {
		const queries = [];
		const element = createPage().CFWQuery.CFWQueryManual.createPage("COMMAND", "parsecsv", query => queries.push(query))[0];
		for(const button of element.querySelectorAll(".cfwq-try")) { button.click(); }

		const ARGENTA = { Firstname: "Argenta", Lastname: "Aurumia", Value: "8008" };
		const AURORA = { Firstname: "Aurora", Lastname: "Bergusson", Value: "42" };
		const HERA = { Firstname: "Hera", Lastname: "Lindstroem", Value: "88" };
		const createMore = (Age, dessert) => ({ Gender: "Female", Age, "Favorite Dessert": dessert+" Tiramisu" });
		const expected = [
			  [AURORA, HERA]
			, [ARGENTA, AURORA, HERA]
			, [{ ...ARGENTA, ...createMore("21", "Coffee") }, { ...AURORA, ...createMore("14", "Strawberry") }, { ...HERA, ...createMore("675", "Amaretto") }]
			, [AURORA, ARGENTA, HERA, { Firstname: "Fernanda", Lastname: "Ramirez", Value: "22" }]
			, [AURORA, HERA]
		];
		assert.equal(queries.length, expected.length);
		queries.forEach((query, index) => assert.deepEqual(getRecords(query), expected[index], query));
	});

	it("the first record is the header, other fields stay the same", () => {
		assert.deepEqual(parse([{ X: "A,B", ID: 0 }, { X: "1,2", ID: 1 }, { X: "3,4", ID: 2 }]), [{ X: { A: "1", B: "2" }, ID: 1 }, { X: { A: "3", B: "4" }, ID: 2 }]);
		assert.deepEqual(parse(["A,B"]), []);
	});

	it("parameters header and separator, in any order", () => {
		const expected = [{ X: { A: "1", B: "2,5" } }, { X: { A: "3", B: "4" } }];
		assert.deepEqual(parse(["1;2,5", "3;4"], "X separator=';' header='A;B'"), expected);
		assert.deepEqual(parse(["1;2,5", "3;4"], "header='A;B' separator=';' X"), expected);
		assert.deepEqual(parse(["1<>2,5", "3 <> 4"], "X separator='<>' header='A<>B'"), expected);
		// a blank header is ignored
		assert.deepEqual(parse(["A,B", "3,4"], "X header=' '"), [{ X: { A: "3", B: "4" } }]);
	});

	it("quotes, missing values and JSON", () => {
		assert.deepEqual(parse(["A,B,C", "\"x, y\",\"say \"\"hi\"\"\", z ", "1,,3", ",2,", "1", "1,2,3,4"]), [
			  { X: { A: "x, y", B: "say \"hi\"", C: "z" } }
			, { X: { A: "1", B: null, C: "3" } }
			, { X: { A: null, B: "2", C: null } }
			, { X: { A: "1", B: null, C: null } }
			, { X: { A: "1", B: "2", C: "3" } }
		]);
		assert.deepEqual(parse(["A|B", "{\"n\": 1}|[1, 2]"], "X separator='|'"), [{ X: { A: { n: 1 }, B: [1, 2] } }]);
	});

	it("multiple lines are an array, with their own header or with the parameter", () => {
		assert.deepEqual(parse(["A,B\n1,2\n3,4", "C\n5"]), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { C: "5" } }]);
		assert.deepEqual(parse(["1,2\r\n3,4", "5,6"], "X header='A,B'"), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { A: "5", B: "6" } }]);
	});

	it("values that are not text, empty or missing", () => {
		assert.deepEqual(parse(["A", { X: 42 }, { X: null }, { X: "" }, { Y: 1 }]), [{ X: 42 }, { X: null }, { X: {} }, { Y: 1 }]);
	});

	it("multiple fields: every field has its own header, only one record is removed for them", () => {
		const rows = [{ X: "A", Y: "B,C" }, { X: "1", Y: "2,3" }, { X: "4", Y: "5,6" }];
		assert.deepEqual(parse(rows, "X Y"), [{ X: { A: "1" }, Y: { B: "2", C: "3" } }, { X: { A: "4" }, Y: { B: "5", C: "6" } }]);
		assert.deepEqual(parse(rows, "[X, Y]"), parse(rows, "X, Y"));
	});

	it("mistakes create a clear message", () => {
		const getMessages = (query, data) => new CFWQuery(query).data(data).execute().messages.map(({ message }) => message).join();
		assert.match(getMessages("| source direct | parsecsv X unknown=1", [{ X: "A" }]), /parsecsv: unknown parameter 'unknown'/);
		assert.match(getMessages("| source direct | parsecsv X", [{ Y: "no header" }, { X: "1,2" }]), /parsecsv: there is no header for the field 'X'/);
	});

	it("parsecsv and other commands without any records", () => {
		assert.deepEqual(getRecords("| source empty records=0 | parsecsv X"), []);
	});

	it("an empty separator for CSV is a mistake", () => {
		const result = new CFWQuery("| source empty | set X='A,B' | parsecsv X separator=''").execute();
		assert.ok(result.messages.some(({ message }) => /separator for CSV data must not be empty/.test(message)), JSON.stringify(result.messages));
	});
});

//#############################################################################################################
// Commands that work with the results of previous queries
//#############################################################################################################

// resultremove without names has to remove all previous results. The Java original iterates over the list it removes
// from, see docs/PORTING.md.
describe("results of previous queries", () => {

	/** Creates queries with the names r1, r2, r3 ..., each of them has one record with the field R. */
	function createResults(count) {
		let query = "";
		for(let i = 1; i <= count; i++) {
			query += "| metadata name='r"+i+"' | source json data='[{\"R\": "+i+"}]';\n";
		}
		return query;
	}

	function execute(query) {
		const result = new CFWQuery(query).execute();
		assert.deepEqual(result.messages, []);
		assert.equal(result.success, true);
		return result.payload;
	}

	const names = payload => payload.map(result => result.metadata.name);
	const LAST = "| metadata name='last' | source json data='[{\"R\": \"last\"}]'";

	for(const count of [1, 2, 3, 4]) {
		it("resultremove without names removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultremove");
			assert.deepEqual(names(payload), ["last"]);
			assert.deepEqual(payload[0].records, [{ R: "last" }]);
		});
	}

	it("resultremove with one name", () => {
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove 'r2'")), ["r1", "r3", "last"]);
	});

	it("resultremove with multiple names, neighbours included", () => {
		assert.deepEqual(names(execute(createResults(4)+LAST+" | resultremove 'r1' 'r2' 'r4'")), ["r3", "last"]);
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove ['r1', 'r2', 'r3']")), ["last"]);
	});

	it("resultremove ignores names that do not exist", () => {
		assert.deepEqual(names(execute(createResults(2)+LAST+" | resultremove 'unknown'")), ["r1", "r2", "last"]);
	});

	for(const count of [1, 2, 3]) {
		it("resultconcat merges and removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultconcat");
			assert.deepEqual(names(payload), ["last"]);
			assert.equal(payload[0].records.length, count + 1);
		});

		it("resultcopy keeps all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultcopy");
			assert.equal(payload.length, count + 1);
			assert.equal(payload.at(-1).records.length, count + 1);
		});
	}

	it("resultjoin and resultcompare only remove the two results they use", () => {
		const joined = execute(createResults(4)+"| metadata name='last' | resultjoin on=(R==R)");
		assert.deepEqual(names(joined), ["r1", "r2", "last"]);

		const compared = execute(createResults(4)+"| metadata name='last' | resultcompare by=[R]");
		assert.deepEqual(names(compared), ["r1", "r2", "last"]);
	});
});

//#############################################################################################################
// Multiple Commands
//#############################################################################################################
describe("the columns are the fields of the records, whatever the order of the commands is", () => {
	const RECORD = "| record [N, V, T] ['a', 1, 'x'] ['b', 2, 'y'] ";
	const FIRST = "| metadata name='q' "+RECORD+"| set C=1 | keep N, C ; ";
	const MIMIC = "| mimic name='q' remove=[metadata, keep] ";
	const QUERIES = {
		  [RECORD+"| set X=1 | keep N"]: "N"
		, [RECORD+"| keep N | set X=1"]: "N,X"
		, [RECORD+"| set X=1 | remove X, V"]: "N,T"
		, [RECORD+"| set X=1 | rename X=Y | keep Y, N"]: "Y,N"
		, [RECORD+"| index name=I | keep I, N | set X=1"]: "I,N,X"
		, [RECORD+"| set X=1 | stats by=X COUNT=count()"]: "X,COUNT"
		, ["| source random records=2 | set X=1 | keep VALUE"]: "VALUE"
		, ["| source random records=2 | keep VALUE | source random records=2 | set X=1 | keep X, VALUE"]: "X,VALUE"
		, [RECORD+"| set X=1 | forwardfill X"]: "N,V,T,X"
		, [RECORD+"| forwardfill V by=N"]: "N,V,T"
		, [FIRST+"| mimic name='q'"]: "N,C"
		, [FIRST+MIMIC]: "N,V,T,C"
		, [FIRST+MIMIC+"| remove V"]: "N,T,C"
		, [FIRST+MIMIC+"| rename V=W | keep W"]: "W"
		, [FIRST+MIMIC+"| set Z=1 | keep Z, C"]: "Z,C"
		, [FIRST+MIMIC+"| stats by=T COUNT=count()"]: "T,COUNT"
		, [FIRST+MIMIC+"| keep C "+MIMIC+"| keep C, V"]: "C,V"
		, [FIRST+MIMIC+"| keep C | source random records=1 | keep C, VALUE"]: "C,VALUE"
		, [FIRST+"| source random records=1 | keep VALUE | mimic name='q' | keep C"]: "C"
		, ["| metadata name='s' | source random records=2 ; | source random records=1 | keep VALUE | mimic name='s' | keep VALUE, FIRSTNAME"]: "VALUE,FIRSTNAME"
		, ["| stored query=1 remove=['keep'] | keep V"]: "V"
	};
	for(const [query, expected] of Object.entries(QUERIES)) {
		it(query, () => {
			CFWQuery.setHooks({ storedQuery: () => RECORD+"| keep N" });
			try {
				const { messages, payload } = new CFWQuery(query).execute();
				assert.deepEqual(messages, []);
				const { detectedFields, records } = payload.at(-1);
				assert.equal(detectedFields.join(), expected);
				assert.deepEqual([...new Set(records.flatMap(record => Object.keys(record)))].sort(), expected.split(",").sort());
			}finally {
				CFWQuery.setHooks({ storedQuery: null });
			}
		});
	}
});

//#############################################################################################################
// Defects of the original that are kept, because a change would change the results of existing queries. These
// tests do not say that the behaviour is good: they make sure that docs/PORTING.md is correct.
//#############################################################################################################
describe("defects of the Java original that are kept: commands", () => {

	const getCrates = (values, settings) => getRecords(new CFWQuery("| source direct | crates by=V "+settings).data(values.map(V => ({ V })))).map(record => record.CRATE);

	it("crates type=number: values between two ranges end in the last crate", () => {
		assert.deepEqual(getCrates([10, 10.5, 11], "type=number step=10"), ["0 - 10", ">= 9991", "11 - 20"]);
	});

	it("crates type=alpha: other values get the last range if the step does not divide 26", () => {
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=10"), ["A - J", "U - Z", "U - Z"]);
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=13"), ["A - M", "N - Z", "Other"]);
	});

	it("topn: the last record is not part of the sum of 'Others'", () => {
		const data = [{ N: "a", V: 100 }, { N: "b", V: 50 }, { N: "c", V: 7 }, { N: "d", V: 1 }];
		const records = getRecords(new CFWQuery("| source direct | topn n=1 value=V label=N others=true").data(data));
		assert.deepEqual(records.map(record => [record.N, record.V]), [["a", 100], ["Others", 57]]);
	});

	it("changepoint and decompose: records of a group that only has null values are returned twice", () => {
		const data = [{ N: 1, V: null }, { N: 2, V: null }];
		for(const command of ["changepoint", "decompose"]) {
			assert.deepEqual(getRecords(new CFWQuery("| source direct | "+command+" field=V").data(data)).map(record => record.N), [1, 2, 1, 2], command);
		}
	});

	it("movstdev: population has no effect", () => {
		const run = population => getRecords(new CFWQuery("| source direct | movstdev field=V period=2 population="+population).data([{ V: 1 }, { V: 5 }, { V: 7 }]));
		assert.deepEqual(run(true), run(false));
	});
});
