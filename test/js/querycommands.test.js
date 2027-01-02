/**************************************************************************************************************
 * Tests for the commands. Tests for the display of the results are in the files rendering, charts and formats.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { CFWQuery } from "../support/cfwquery.js";
import { ALL_LIBRARIES, CHART_LIBRARIES, createPage, EVIL } from "../support/page.js";
import { getRecords, PEOPLE } from "../support/queries.js";

/*****************************************************************************************************
 * Command bollbands: adds a moving average with a lower and an upper band.
 *****************************************************************************************************/
describe("bollbands", () => {

	//================================================================
	// Without the parameter period, the result has to be the same as with the
	// default value in the manual.
	//================================================================
	it("bollbands has the documented defaults", () => {
		const records = getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V");
		assert.match(CFWQuery.CFWQueryManual.getPageHTML("COMMAND", "bollbands"), /Default: 20/);
		assert.deepEqual(records, getRecords("| source empty records=25 | set V=count() T=count() | bollbands field=V period=20"));
		assert.ok(records[24]["boll-lower"] < records[24]["boll-movavg"] && records[24]["boll-movavg"] < records[24]["boll-upper"], JSON.stringify(records[24]));
	});

	//================================================================
	// The distance of the bands is a multiple of the standard deviation. It must not
	// drop after a period of 20, and must not grow without a limit.
	//================================================================
	it("the width of the bands fits to the period", () => {
		/** Returns how many standard deviations are between the average and the upper band. */
		function getFactor(period) {
			const values = Array.from({ length: period }, (_, i) => i % 7);
			const average = values.reduce((sum, value) => sum + value, 0) / period;
			const stdev = Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (period - 1));
			const query = new CFWQuery("| source direct | bollbands field=V period="+period).data(values.map(V => ({ V })));
			const last = getRecords(query).at(-1);
			return (last["boll-upper"] - last["boll-movavg"]) / stdev;
		}

		for(const [period, factor] of [[10, 1.5], [20, 2], [21, 2.017], [35, 2.25], [50, 2.5], [51, 2.5], [100, 2.5]]) {
			assert.ok(Math.abs(getFactor(period) - factor) < 0.001, "period "+period+": "+getFactor(period));
		}
	});
});

/*****************************************************************************************************
 * Command psar: adds the parabolic SAR. The expected values have been calculated by hand.
 *****************************************************************************************************/
describe("psar", () => {

	const RISING = [[20, 15], [21, 16], [22, 17], [23, 18], [24, 19]];
	const FALLING = [[24, 19], [23, 18], [22, 17], [21, 16], [20, 15]];

	/** Returns the values of psar for a list of [high, low]. */
	function calculate(prices, parameters = "") {
		const query = new CFWQuery("| source direct | psar high=HIGH low=LOW "+parameters);
		return getRecords(query.data(prices.map(([HIGH, LOW]) => ({ HIGH, LOW })))).map(({ psar }) => psar);
	}

	//================================================================
	// A rising trend starts at the first low value, a falling trend at the first
	// high value.
	//================================================================
	it("starts at the low or at the high value", () => {
		assert.deepEqual(calculate(RISING), [null, null, 15, 15.42, 16.0264]);
		assert.deepEqual(calculate(FALLING), [null, null, 24, 23.58, 22.9736]);

		//-------------------------------------------
		// Higher low: rising, although the high is lower
		assert.equal(calculate([[20, 10], [19, 12], [19, 13]])[2], 10);
	});

	//================================================================
	// The precision is for the prices. The acceleration of 0.02 must not be rounded
	// to zero.
	//================================================================
	it("a low precision does not stop the acceleration", () => {
		const exact = calculate(RISING);
		for(const precision of [0, 1, 2]) {
			calculate(RISING, "precision="+precision).forEach((value, index) => {
				assert.ok(Math.abs(value - exact[index]) < 0.1, "precision "+precision+": "+value+" instead of "+exact[index]);
			});
		}
	});
});

/*****************************************************************************************************
 * Command decompose: splits the values into trend, seasonality and residual.
 *****************************************************************************************************/
describe("decompose", () => {

	const SEASON = [7, -1, -1, -1, -1, -1, -1, -1];

	/** Decomposes 64 values that repeat after 8 records: base + season. */
	function decompose(base, multiplicative) {
		const data = Array.from({ length: 64 }, (_, i) => ({ V: base + SEASON[i % 8] }));
		return getRecords(new CFWQuery("| source direct | decompose field=V period=8 multiplicative="+multiplicative).data(data));
	}

	//================================================================
	// The first seven records have no trend, because the average needs eight values.
	// They must not have an influence on the seasonality.
	//================================================================
	it("records without a trend are not part of the seasonality", () => {
		//-------------------------------------------
		// Additive
		const additive = decompose(100, false);
		assert.deepEqual(additive.map(({ seasonal }) => seasonal), additive.map((_, i) => SEASON[i % 8]));
		assert.deepEqual(additive[20], { V: 99, trend: 100, seasonal: -1, residual: 0 });

		//-------------------------------------------
		// Multiplicative
		const multiplicative = decompose(100, true);
		assert.deepEqual(multiplicative.map(({ seasonal }) => seasonal), multiplicative.map((_, i) => (100 + SEASON[i % 8]) / 100));
		assert.deepEqual(multiplicative[20], { V: 99, trend: 100, seasonal: 0.99, residual: 1 });
	});

	//================================================================
	// A trend of zero is a normal value if the components are added. It is only not
	// possible to divide by it.
	//================================================================
	it("a trend of exactly zero", () => {
		const additive = decompose(0, false);
		assert.deepEqual(additive.map(({ seasonal }) => seasonal), additive.map((_, i) => SEASON[i % 8]));
		assert.deepEqual(additive[16], { V: 7, trend: 0, seasonal: 7, residual: 0 });

		assert.deepEqual(decompose(0, true)[16], { V: 7, trend: 0, seasonal: 1, residual: 1 });
	});
});

/*****************************************************************************************************
 * Command movstdev: adds a moving standard deviation.
 *****************************************************************************************************/
describe("movstdev", () => {

	//================================================================
	// The population divides by the number of values, the sample by one less.
	//================================================================
	it("population and sample", () => {
		const run = parameter => getRecords(new CFWQuery("| source direct | movstdev field=V name=S period=2 "+parameter).data([{ V: 1 }, { V: 5 }, { V: 7 }])).map(({ S }) => S);
		assert.deepEqual(run("population=true"), [null, 2, 1]);
		assert.deepEqual(run("population=false"), [null, 2.828427, 1.414214]);
		assert.deepEqual(run(""), run("population=false"));
	});
});

/*****************************************************************************************************
 * The parameter precision is the number of digits after the decimal point. Only the result is rounded.
 *****************************************************************************************************/
describe("precision", () => {

	const VALUES = [1000, 2, 24, 493.13];

	/** Returns the values of a field after executing the command. */
	function run(command, field, values = VALUES) {
		return getRecords(new CFWQuery("| source direct | "+command).data(values.map(V => ({ V })))).map(record => record[field]);
	}

	//================================================================
	// Standard deviation of (1000, 2, 24) and (2, 24, 493.13).
	//================================================================
	it("movstdev", () => {
		assert.deepEqual(run("movstdev field=V name=R period=3 precision=3", "R"), [null, null, 569.951, 277.421]);
		assert.deepEqual(run("movstdev field=V name=R period=3 precision=0", "R"), [null, null, 570, 277]);
		assert.deepEqual(run("movstdev field=V name=R period=2 precision=2", "R", [1000000, 1000001]), [null, 0.71]);
	});

	//================================================================
	// Difference in percent, with the defined number of decimals.
	//================================================================
	it("movdiff", () => {
		assert.deepEqual(run("movdiff field=V name=R period=2 precision=3", "R", [3, 740.74, 1]), [null, 24591.333, -99.865]);
		assert.deepEqual(run("movdiff field=V name=R period=2", "R", [3, 1000000]), [null, 33333233.333333]);
	});

	//================================================================
	// The bands are average +/- 1.15 * standard deviation for a period of 3.
	//================================================================
	it("bollbands", () => {
		const command = "bollbands field=V prefix='B' period=3 precision=3";
		assert.deepEqual(run(command, "Bmovavg"), [null, null, 342, 173.043]);
		assert.deepEqual(run(command, "Bupper"), [null, null, 997.444, 492.077]);
		assert.deepEqual(run(command, "Blower"), [null, null, -313.444, -145.991]);
	});

	//================================================================
	// Gains and losses of the last three changes: 5 and 2, then 1 and 2.
	//================================================================
	it("rsi", () => {
		const values = [1, 5, 3, 4, 4];
		assert.deepEqual(run("rsi field=V name=R period=3 precision=3", "R", values), [null, null, null, 71.429, 33.333]);
		assert.deepEqual(run("rsi field=V name=R period=3 precision=0", "R", values), [null, null, null, 71, 33]);

		//-------------------------------------------
		// Small values, only gains, only losses
		assert.deepEqual(run("rsi field=V name=R period=3 precision=1", "R", values.map(value => value / 1000)), [null, null, null, 71.4, 33.3]);
		assert.deepEqual(run("rsi field=V name=R period=2 precision=2", "R", [1, 2, 3]), [null, null, 100]);
		assert.deepEqual(run("rsi field=V name=R period=2 precision=2", "R", [3, 2, 1]), [null, null, 0]);

		//-------------------------------------------
		// No changes at all
		assert.deepEqual(run("rsi field=V name=R period=2 precision=2", "R", [5, 5, 5, 5]), [null, null, 50, 50]);
	});

	//================================================================
	// Difference to the first value in percent, or the value compared to the base.
	//================================================================
	it("index", () => {
		const values = [3, 4, 3.001];
		assert.deepEqual(run("index field=V name=R", "R", values), [0, 33.333333, 0.033333]);
		assert.deepEqual(run("index field=V name=R precision=2", "R", values), [0, 33.33, 0.03]);
		assert.deepEqual(run("index field=V name=R precision=2 base=100", "R", values), [100, 133.33, 100.03]);
		assert.deepEqual(run("index field=V name=R precision=0 base=1000", "R", values), [1000, 1333, 1000]);
	});

	//================================================================
	// The score has no parameter for the precision, and is rounded to six decimals.
	//================================================================
	it("score", () => {
		assert.deepEqual(run("score 'a'=[1, V] 'b'=[2, 0]", "score", [1, 2, 3]), [0.333333, 0.666667, 1]);
		assert.deepEqual(run("score 'a'=[1.0, 10] 'b'=[4.0, 100]", "score", [1]), [82]);
	});
});

/*****************************************************************************************************
 * Values that are zero or null can make a calculation impossible. There has to be a result for every
 * record, and not an error for the whole query.
 *****************************************************************************************************/
describe("calculations with zero and null", () => {

	/** Executes the command without any message, and returns the values of a field. */
	function run(command, field, values) {
		const result = new CFWQuery("| source direct | "+command).data(values.map(V => ({ V }))).execute();
		assert.deepEqual(result.messages, []);
		assert.equal(result.payload[0].records.length, values.length);
		return result.payload[0].records.map(record => record[field]);
	}

	//================================================================
	// Nothing can be compared to a first value of zero, so there is no index.
	//================================================================
	it("index: the first value is zero", () => {
		assert.deepEqual(run("index field=V name=R", "R", [0, 4, 0, null]), [null, null, null, null]);
		assert.deepEqual(run("index field=V name=R base=100", "R", [null, 0, 4]), [null, null, null]);

		//-------------------------------------------
		// Other groups, and zero at another position
		const groups = [{ G: "a", V: 0 }, { G: "b", V: 2 }, { G: "a", V: 1 }, { G: "b", V: 3 }];
		assert.deepEqual(getRecords(new CFWQuery("| source direct | index by=G field=V name=R").data(groups)).map(({ R }) => R), [null, 0, null, 50]);
		assert.deepEqual(run("index field=V name=R", "R", [4, 0, 5]), [0, -100, 25]);
	});

	//================================================================
	// A score without a value or weight is ignored. There is no total score if no
	// weight is left.
	//================================================================
	it("score: weights of zero, and null values", () => {
		assert.deepEqual(run("score 'a'=[0, 10]", "score", [1]), [null]);
		assert.deepEqual(run("score 'a'=[1, 10] 'b'=[-1, 20]", "score", [1]), [null]);
		assert.deepEqual(run("score 'a'=[1, V] 'b'=[3, 10]", "score", [null, 20, 0]), [10, 12.5, 7.5]);
		assert.deepEqual(run("score 'a'=[V, 20] 'b'=[1, 10]", "score", [null, 1]), [10, 15]);
		assert.deepEqual(run("score 'a'=[1, V]", "score", [null, 3]), [null, 3]);

		//-------------------------------------------
		// The details show the value that is missing
		const [details] = run("score 'a'=[1, V] 'b'=[3, 10]", "scoredetails", [null]);
		assert.deepEqual([details.scores.a, details.scores.b, details._sumWeights, details._score], [null, 10, 3, 10]);
	});

	//================================================================
	// A group that only has null values has no outliers.
	//================================================================
	it("outlier: all values are null", () => {
		assert.deepEqual(run("outlier field=V name=R", "R", [null, null]), [null, null]);
		assert.deepEqual(run("outlier field=V name=R", "R", [null, 1, 2, 1, 2, 1, 2, 90]), [null, false, false, false, false, false, false, true]);
	});

	//================================================================
	// Null values are replaced with the last value, whatever their number is.
	//================================================================
	it("decompose: multiple null values in a row", () => {
		const command = "decompose field=V period=2 multiplicative=false";
		assert.deepEqual(run(command, "trend", [5, 6, null, null, null, 7, 8, null, null]), [0, 5.5, 6, 6, 6, 6.5, 7.5, 8, 8]);
		assert.deepEqual(run(command, "trend", [null, null, 5, 6, null, null, 8]), [null, null, 0, 5.5, 6, 6, 7]);
	});
});

/*****************************************************************************************************
 * Differences in percent: positive if the value is rising, and negative if it is falling.
 *****************************************************************************************************/
describe("differences in percent", () => {

	// old value, new value >> difference
	const DIFFERENCES = [
		  [-10, -5, 50]
		, [-5, -10, -100]
		, [-10, 10, 200]
		, [10, -10, -200]
		, [10, 15, 50]
		, [10, 5, -50]
		, [10, 0, -100]
		, [-10, 0, 100]
		, [-10, -10, 0]
		, [0, 0, 0]
	];

	//================================================================
	// Compares a value with the one before.
	//================================================================
	it("movdiff", () => {
		const run = values => getRecords(new CFWQuery("| source direct | movdiff field=V name=R period=2").data(values.map(V => ({ V })))).map(({ R }) => R);
		for(const [older, younger, expected] of DIFFERENCES) {
			assert.deepEqual(run([older, younger]), [null, expected], older+" >> "+younger);
		}

		//-------------------------------------------
		// No difference: old value is zero, or there is no new value
		assert.deepEqual(run([0, 5]), [null, null]);
		assert.deepEqual(run([10, null]), [null, null]);
	});

	//================================================================
	// Compares the values of two results.
	//================================================================
	it("resultcompare", () => {
		const createResult = index => "| record [N, V] "+DIFFERENCES.map((row, i) => "["+i+", "+row[index]+"]").join(" ");
		const records = getRecords(new CFWQuery(createResult(0)+" ; "+createResult(1)+" ; | resultcompare by=N | sort N"));
		assert.deepEqual(records.map(record => [record.V_A, record.V_B, record["V_%"]]), DIFFERENCES);
		assert.deepEqual(records.map(record => record.V_Diff), DIFFERENCES.map(([older, younger]) => younger - older));
	});
});

/*****************************************************************************************************
 * Command topn: keeps the highest values, and summarizes the others.
 *****************************************************************************************************/
describe("topn", () => {

	//================================================================
	// The record 'Others' has the sum of all records that are not in the result,
	// also if there is only one.
	//================================================================
	it("'Others' is the sum of all other records", () => {
		const data = [{ N: "a", V: 100 }, { N: "b", V: 50 }, { N: "c", V: 7 }, { N: "d", V: 1 }];
		const run = n => getRecords(new CFWQuery("| source direct | topn value=V label=N others=true n="+n).data(data)).map(({ N, V }) => [N, V]);
		assert.deepEqual(run(1), [["a", 100], ["Others", 58]]);
		assert.deepEqual(run(3), [["a", 100], ["b", 50], ["c", 7], ["Others", 1]]);
		assert.deepEqual(run(4), [["a", 100], ["b", 50], ["c", 7], ["d", 1]]);
	});
});

/*****************************************************************************************************
 * Command changepoint: finds the records where the level of the values changes.
 *****************************************************************************************************/
describe("changepoint", () => {

	const LOW = Array(10).fill(0);
	const HIGH = Array(10).fill(100);

	/** Returns the positions of the records that are a changepoint. */
	function find(values, parameters = "") {
		const query = new CFWQuery("| source direct | changepoint field=V name=R period=10 "+parameters).data(values.map(V => ({ V })));
		return getRecords(query).flatMap(({ R }, index) => R ? [index] : []);
	}

	//================================================================
	// The changepoint is the first record with the new level, and not one of the
	// records before it.
	//================================================================
	it("reports the exact record", () => {
		assert.deepEqual(find([...LOW, ...HIGH]), [10]);
		assert.deepEqual(find([...HIGH, ...LOW]), [10]);
		assert.deepEqual(find([...LOW, ...HIGH, ...LOW]), [10, 20]);
		assert.deepEqual(find([...LOW, ...HIGH, ...HIGH.map(value => value + 50)]), [10, 20]);
		assert.deepEqual(find([...LOW, ...LOW]), []);

		//-------------------------------------------
		// With small differences between the values
		const wave = [...LOW, ...HIGH].map((value, index) => value + [0, 4, -3, 2, -4][index % 5]);
		assert.deepEqual(find(wave), [10]);
	});

	//================================================================
	// A higher sensitivity finds less changes, but a clear change is always found.
	//================================================================
	it("sensitivity of 2 and more", () => {
		for(const sensitivity of [0.5, 1, 1.5, 2, 3, 10]) {
			assert.deepEqual(find([...LOW, ...HIGH], "sensitivity="+sensitivity), [10], "sensitivity "+sensitivity);
		}

		const wave = [...LOW, ...LOW.map(() => 10)].map((value, index) => value + [0, 4, -3, 2, -4][index % 5]);
		assert.deepEqual(find(wave, "sensitivity=1.5"), [10]);
		assert.deepEqual(find(wave, "sensitivity=3"), []);
	});
});

/*****************************************************************************************************
 * Command movoutlier: finds values that are far away from the values around them.
 *****************************************************************************************************/
describe("movoutlier", () => {

	/** Returns the positions of the records that are an outlier. */
	function find(values, parameters = "") {
		const query = new CFWQuery("| source direct | movoutlier field=V name=R period=10 "+parameters).data(values.map(V => ({ V })));
		return getRecords(query).flatMap(({ R }, index) => R ? [index] : []);
	}

	/** Returns 21 equal values with some changes: position >> value */
	const createValues = changes => Object.assign(Array(21).fill(10), changes);

	//================================================================
	// The median of the distances is zero if more than half of the values are equal.
	// The outliers have to be found anyway.
	//================================================================
	it("most of the values are equal", () => {
		assert.deepEqual(find(createValues({ 10: 100 })), [10]);
		assert.deepEqual(find(createValues({ 10: -100 })), [10]);
		assert.deepEqual(find(createValues({ 10: 100 }), "sensitivity=3.5"), [10]);
		assert.deepEqual(find(createValues({ 8: 100, 12: 100 }), "sensitivity=3.5"), [8, 12]);
		assert.deepEqual(find(createValues({ 8: 11, 12: 100 })), [12]);
		assert.deepEqual(find(createValues({})), []);
	});

	//================================================================
	// Values that are all different use the median of the distances.
	//================================================================
	it("different values", () => {
		const values = Array.from({ length: 21 }, (_, i) => 10 + [0, 3, 1, 4, 2][i % 5]);
		assert.deepEqual(find(values, "sensitivity=3.5"), []);
		values[10] = 50;
		assert.deepEqual(find(values, "sensitivity=3.5"), [10]);
	});

	//================================================================
	// The manual has to explain the method that is used.
	//================================================================
	it("the manual describes the modified Z-score", () => {
		const html = CFWQuery.CFWQueryManual.getPageHTML("COMMAND", "movoutlier");
		assert.match(html, /modified Z-score/);
		assert.doesNotMatch(html, /Quantile|IQR|changepoint/i);
	});
});

/*****************************************************************************************************
 * Command percentiles: percentage of the records with the same or a lower value.
 *****************************************************************************************************/
describe("percentiles", () => {

	/** Returns value and percentile of all records. */
	function calculate(values, target = "P") {
		const query = new CFWQuery("| source direct | percentiles "+target+"=V").data(values.map(V => ({ V })));
		return getRecords(query).map(record => (target === "V") ? record.V : [record.V, record.P]);
	}

	//================================================================
	// Records with equal values have the same percentile, whatever their order is.
	//================================================================
	it("equal values have the same percentile", () => {
		assert.deepEqual(calculate([5, 1, 5, 9]), [[1, 25], [5, 75], [5, 75], [9, 100]]);
		assert.deepEqual(calculate([5, 5, 5]), [[5, 100], [5, 100], [5, 100]]);
		assert.deepEqual(calculate([2, 1, 1]), [[1, 66.667], [1, 66.667], [2, 100]]);
		assert.deepEqual(calculate(["b", "a", "b"]), [["a", 33.333], ["b", 100], ["b", 100]]);
		assert.deepEqual(calculate([4, null, null, 4]), [[null, 50], [null, 50], [4, 100], [4, 100]]);
	});

	//================================================================
	// Different values are not changed, and the value can be replaced.
	//================================================================
	it("different values", () => {
		assert.deepEqual(calculate([3, 1, 10]), [[1, 33.333], [3, 66.667], [10, 100]]);
		assert.deepEqual(calculate([5, 1, 5, 9], "V"), [25, 75, 75, 100]);
	});
});

/*****************************************************************************************************
 * Command crates: puts the values into ranges.
 *****************************************************************************************************/
describe("crates", () => {

	//================================================================
	// A step below one would never reach the end of the alphabet. There has to be a
	// message instead of an endless loop.
	//================================================================
	it("a step that would never end: message", () => {
		const crates = new CFWQuery("| source random records=2 | crates by=FIRSTNAME type=alpha step=0.5").execute();
		assert.ok(crates.messages.some(({ message }) => /has to be 1 or greater/.test(message)));
	});

	//================================================================
	// A step of zero is replaced by the default value.
	//================================================================
	it("crates: type alpha with step 0 uses the default of 10", () => {
		const query = step => new CFWQuery("| source direct | crates by=FIRSTNAME type=alpha step="+step).data(PEOPLE);
		assert.deepEqual(getRecords(query(0)), getRecords(query(10)));
	});
});

/*****************************************************************************************************
 * Command execute: evaluates functions without changing the records.
 *****************************************************************************************************/
describe("execute (command)", () => {

	//================================================================
	// Counts how many times the functions are executed. It has to be once, no matter
	// if there are zero, one or many records.
	//================================================================
	it("command execute: the functions are executed once, the command ends by itself", () => {
		for(const count of [0, 1, 500]) {
			const result = new CFWQuery("| globals n=0 | source empty records="+count+" | execute globals('n', globals('n')+1) | set A=1 ; | source empty | set N=globals('n')").execute();
			assert.deepEqual(result.messages, [], count+" records");
			assert.equal(result.payload[0].records.length, count);
			assert.equal(result.payload[1].records[0].N, 1);
		}
	});
});

/*****************************************************************************************************
 * Command chart: checks that the parameters of a query arrive in Chart.js. More tests are in the
 * file charts.test.js.
 *****************************************************************************************************/
describe("chart", () => {

	const TIME = 1700000000000;

	//================================================================
	// Executes a query with several parameters and checks the options of the chart.
	//================================================================
	it("works with a real query", () => {
		//-------------------------------------------
		// Execute Query
		const page = createPage(CHART_LIBRARIES);
		const result = new page.CFWQuery("| source random records=50 | chart by=[LOCATION] type=bar x=TIME y=VALUE stacked=true ymax=200 legendpos=top").execute(page.target);
		assert.equal(result.success, true);

		//-------------------------------------------
		// Check Options
		const chart = page.window.Chart.getChart(page.target.querySelector("canvas"));
		assert.equal(chart.options.scales.y.stacked, true);
		assert.equal(chart.options.scales.y.suggestedMax, 200);
		assert.equal(chart.options.plugins.legend.position, "top");
		assert.equal(page.target.querySelectorAll(".cfwq-message").length, 0);
	});

	//================================================================
	// Values around 1000 look like a flat line if the axis starts at 0. With
	// ymin=null the axis starts near the lowest value.
	//================================================================
	it("ymin=null: the y-axis adapts to the values, by default it starts at 0", () => {
		//-------------------------------------------
		// Function that returns the start of the y-axis
		const page = createPage(CHART_LIBRARIES);
		const data = [980, 1010, 995].map((VALUE, index) => ({ TIME: TIME + index*1000, VALUE }));
		const getMin = parameters => {
			new page.CFWQuery("| source direct | chart x=TIME y=VALUE "+parameters).data(data).execute(page.target);
			const chart = page.window.Chart.getChart(page.target.querySelector("canvas"));
			chart.attached = true;
			chart.update();
			return chart.scales.y.min;
		};

		//-------------------------------------------
		// Fixed start
		assert.equal(getMin(""), 0);
		assert.equal(getMin("ymin=0"), 0);
		assert.ok(getMin("ymin=-500") <= -500);

		//-------------------------------------------
		// Start depends on the values
		for(const parameters of ["ymin=null", "ymin=null type=area", "settings={ymin: null}"]) {
			const min = getMin(parameters);
			assert.ok(min > 0 && min <= 980, parameters+": "+min);
		}
	});
});

/*****************************************************************************************************
 * Commands chartfields and displayfields: show the content of fields as charts, tiles, tables and so on. The tests
 * check what is returned, and also what is really on the page.
 *****************************************************************************************************/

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
	/*****************************************************************************************************
	 * Commands chartfields and displayfields: different ways to define the fields. Every test is
	 * executed for both commands.
	 *****************************************************************************************************/
	describe(command+": which fields are formatted", () => {

		const FIELDS = {
			  "an array": "[LIST, NUMBER]"
			, "the function fields()": "fields(NAME)"
			, "fields() with metadata": "fields(meta(BY))"
		};
		for(const [name, fields] of Object.entries(FIELDS)) {
			//================================================================
			// Selects the same two fields in different ways. The cells show a chart or
			// display, and records without the field are not changed.
			//================================================================
			it(name, () => {
				//-------------------------------------------
				// Execute Query
				const { result, records, formats, rows } = executeOnPage("| meta BY=[NAME] | "+command+" fields="+fields+" "+parameters);
				assert.deepEqual(result.messages, []);
				assert.deepEqual(formats, { LIST: [["special"]], NUMBER: [["special"]] });
				assert.deepEqual(rows.map(cells => cells.map(hasDisplay)), [[false, true, true], [false, true, true], [false, false, false]]);

				//-------------------------------------------
				// Check the content of the cells
				assert.equal(records[0].NAME, "a");
				assert.deepEqual(records[0].LIST.queryResults.records, RECORDS[0].LIST);
				assert.deepEqual(records[1].LIST.queryResults.records, [RECORDS[1].LIST], "an object is a single record");
				assert.deepEqual(records[0].NUMBER.queryResults.records, [{ value: 7 }], "a value is a single record");
				assert.deepEqual(records[1].NUMBER.queryResults.records, [{ value: null }]);
				assert.deepEqual(records[2], { NAME: "c" }, "missing fields are not added");
			});
		}

		//================================================================
		// A single field without an array works too, all other fields keep their value.
		//================================================================
		it("a single name, other fields are not changed", () => {
			const { records, formats, rows } = executeOnPage("| "+command+" fields=LIST "+parameters);
			assert.deepEqual(formats, { LIST: [["special"]] });
			assert.equal(records[0].NUMBER, 7);
			assert.equal(rows[0][2].textContent, "7");
		});

		//================================================================
		// The function fields() has to return the new name of the field.
		//================================================================
		it("a renamed field", () => {
			const { formats, rows } = executeOnPage("| rename LIST=OTHER | "+command+" fields=fields([NAME, NUMBER]) "+parameters);
			assert.deepEqual(formats, { OTHER: [["special"]] });
			assert.equal(rows.flat().filter(hasDisplay).length, 2);
		});

		for(const fields of ["[k, m]", "fields(NAME)"]) {
			//================================================================
			// The command statsmatrix formats its columns as lists. This format must not
			// replace the chart or the display in the cell.
			//================================================================
			it("after statsmatrix with fields="+fields, () => {
				//-------------------------------------------
				// Execute Query
				const { formats, records, rows, page } = executeOnPage(STATSMATRIX+"| "+command+" fields="+fields+" "+parameters, MATRIX);
				assert.deepEqual(formats, { NAME: [LIST_FORMAT], k: [LIST_FORMAT, ["special"]], m: [LIST_FORMAT, ["special"]] });
				assert.deepEqual(records[0].k.queryResults.records, MATRIX.slice(0, 2));

				//-------------------------------------------
				// Check the page
				assert.deepEqual(rows[0].map(hasDisplay), [false, true, true]);
				assert.equal(page.target.querySelectorAll("td ul").length, 0, "no list with the content of the object");
				assert.doesNotMatch(page.target.textContent, /query ?results/i);
			});
		}

		//================================================================
		// A format that is added afterwards is applied together with the display, and
		// does not replace it.
		//================================================================
		it("formats added by later commands are kept", () => {
			const { formats } = executeOnPage("| "+command+" fields=[LIST] "+parameters+" | formatfield LIST=['align', 'right']");
			assert.deepEqual(formats, { LIST: [["special"], ["align", "right"]] });
		});

		//================================================================
		// Without any record there is nothing to format, and there must be no message.
		//================================================================
		it("no records", () => {
			const { result, records } = executeOnPage("| filter NAME == 'z' | "+command+" fields=[LIST] "+parameters);
			assert.deepEqual(result.messages, []);
			assert.deepEqual(records, []);
		});
	});

	/*****************************************************************************************************
	 * Commands chartfields and displayfields: the size of the cells, and the settings for the content.
	 *****************************************************************************************************/
	describe(command+": size and settings", () => {

		//================================================================
		// Without any parameter, the content uses the default width of the command and
		// the height of the cell.
		//================================================================
		it("default size", () => {
			//-------------------------------------------
			// Check the result
			const { records, rows } = executeOnPage("| "+command+" fields=[LIST] "+parameters);
			assert.deepEqual([records[0].LIST.format, records[0].LIST.height, records[0].LIST.width], ["display", "100%", width]);

			//-------------------------------------------
			// Check the page
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["100%", width]);
			assert.ok(rows[0][1].querySelector(".cfwq-nested-auto") !== null, "has a minimal height");
		});

		//================================================================
		// The parameters height and width define a fixed size.
		//================================================================
		it("height and width", () => {
			const { rows } = executeOnPage("| "+command+" fields=[LIST] height='70px' width='220px' "+parameters);
			const { style } = rows[0][1].querySelector(".cfwq-nested");
			assert.deepEqual([style.height, style.width], ["70px", "220px"]);
			assert.equal(rows[0][1].querySelector(".cfwq-nested-auto"), null);
		});

		//================================================================
		// The settings of the cells and the settings of the whole result must not be
		// mixed.
		//================================================================
		it("the settings are only used for the cells", () => {
			const { payload, records } = executeOnPage("| "+command+" fields=[LIST] "+parameters+" | display as=panels");
			const { displaySettings } = records[0].LIST.queryResults;
			assert.equal(displaySettings.menu, false);
			assert.equal(displaySettings.as, (command === "chartfields") ? "chart" : "table");
			assert.deepEqual([payload.displaySettings.as, payload.displaySettings.x], ["panels", undefined]);
		});

		//================================================================
		// A value without the name of a parameter is a mistake, and creates an error
		// message.
		//================================================================
		it("only parameters are allowed", () => {
			const { result } = executeOnPage("| "+command+" LIST");
			assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && message.includes(command+": Only parameters(key=value) are allowed.")), JSON.stringify(result.messages));
		});

		//================================================================
		// The names and values of the inner records can contain HTML, which has to be
		// shown as text.
		//================================================================
		it("content is shown as text", () => {
			const records = [{ NAME: "a", LIST: [{ T: 1000, V: 1, [EVIL]: EVIL, S: EVIL }] }];
			const { page } = executeOnPage("| "+command+" fields=[LIST] by=S "+parameters, records);
			assert.equal(page.window.isHacked, undefined);
			assert.equal(page.target.querySelectorAll("img, script").length, 0);
		});
	});
}

/*****************************************************************************************************
 * Command chartfields: shows the records in a field as a small chart.
 *****************************************************************************************************/
describe("chartfields: charts", () => {

	//================================================================
	// The records of a cell are only used for the chart in this cell.
	//================================================================
	it("every cell has a chart with it's own data", () => {
		const { charts } = executeOnPage("| chartfields fields=[LIST] type=bar by=[S] x=T y=V");
		assert.deepEqual(charts.map(chart => chart.config.type), ["bar", "bar"]);
		const data = charts.map(chart => plain(chart.data.datasets.map(dataset => [dataset.label, dataset.data])));
		assert.deepEqual(data, [
			  [['S="x" / V', [{ x: 1000, y: 2 }]], ['S="y" / V', [{ x: 2000, y: 5 }]]]
			, [['S="x" / V', [{ x: 3000, y: 4 }]]]
		]);
	});

	//================================================================
	// A chart in a cell cannot use a percentage as width. The default is used and a
	// warning is shown.
	//================================================================
	it("percentage as width gives a warning", () => {
		const { result, records } = executeOnPage("| chartfields fields=[LIST] x=T y=V width='50%'");
		assert.deepEqual(result.messages, [{ type: "WARNING", message: "chartfields: percentage values for parameter 'width' are not supported. Using 150px as default." }]);
		assert.equal(records[0].LIST.width, "150px");
	});

	//================================================================
	// The command can also be used with the name formatchart.
	//================================================================
	it("the second name formatchart", () => {
		assert.equal(executeOnPage("| formatchart fields=[LIST] x=T y=V").charts.length, 2);
	});

	//================================================================
	// The charts are also shown in panels, tiles and cards.
	//================================================================
	it("in other displays than tables", () => {
		for(const as of ["panels", "tiles", "cards"]) {
			assert.equal(executeOnPage("| chartfields fields=[LIST] x=T y=V | display as="+as).charts.length, 2, as);
		}
	});
});

/*****************************************************************************************************
 * Command displayfields: shows the records in a field with one of the displays, for example as table
 * or as tiles.
 *****************************************************************************************************/
describe("displayfields: displays", () => {

	//================================================================
	// Every cell contains a table with the names of the fields as header.
	//================================================================
	it("a table shows the fields of the records in the cell", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["T", "V", "S"], ["1000", "2", "x"], ["2000", "5", "y"]]);
		assert.deepEqual(readTable(rows[1][1].querySelector("table")), [["T", "V", "S"], ["3000", "4", "x"]]);
	});

	//================================================================
	// If only some of the inner records have a field, it still needs its own column.
	//================================================================
	it("fields that are not in every record", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST]", [{ LIST: [{ A: 1 }, { A: 2, B: 3 }] }]);
		assert.deepEqual(readTable(rows[0][0].querySelector("table"))[0], ["A", "B"]);
	});

	//================================================================
	// Defines the columns of the inner table and their order.
	//================================================================
	it("visiblefields", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] visiblefields=[S, V]");
		assert.deepEqual(readTable(rows[0][1].querySelector("table")), [["S", "V"], ["x", "2"], ["y", "5"]]);
	});

	//================================================================
	// Shows the inner records as JSON.
	//================================================================
	it("as=json", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] as=json");
		assert.deepEqual(JSON.parse(rows[0][1].querySelector("pre").textContent), RECORDS[0].LIST);
	});

	//================================================================
	// Shows a tile for every inner record. The menu of the display would need too
	// much space in a cell.
	//================================================================
	it("as=tiles, without a menu", () => {
		const { rows } = executeOnPage("| displayfields fields=[LIST] as=tiles");
		assert.equal(rows[0][1].querySelectorAll(".cfwq-tile").length, 2);
		assert.equal(rows[0][1].querySelector(".cfwq-dataviewer-menu"), null);
	});
});

/*****************************************************************************************************
 * Executes the first example on the manual page of the commands, like a user would do it with the
 * button 'Try it'.
 *****************************************************************************************************/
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

	//================================================================
	// Every cell needs a chart with one series per warehouse and class, in the size
	// that is defined in the example.
	//================================================================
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

	//================================================================
	// Every cell needs a tile with a bar, which has one colored part for each of the
	// inner records.
	//================================================================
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

/*****************************************************************************************************
 * Command formatquery: adds a button to every record, which executes another query.
 *****************************************************************************************************/
describe("formatquery", () => {

	//================================================================
	// The label is '+' if none is defined, and it must never be empty. Screen
	// readers get the text 'Details' instead.
	//================================================================
	it("the default label of a button of formatquery is '+'", async () => {
		//-------------------------------------------
		// Function that executes the query and returns the buttons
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

		//-------------------------------------------
		// Default label
		const { page, buttons, record } = getButtons("");
		assert.equal(record.More.label, "+");
		for(const button of buttons) {
			assert.equal(button.textContent, "+");
			assert.equal(button.getAttribute("aria-label"), "Details");
		}
		buttons[0].click();
		await new Promise(resolve => setTimeout(resolve, 150));
		assert.match(page.document.querySelector(".cfwq-modal .cfwq-editor-results").textContent, /42/);

		//-------------------------------------------
		// Never an empty button
		assert.equal(getButtons("label=''").buttons[0].textContent, "+");

		//-------------------------------------------
		// Own labels replace the default
		const [withLabel] = getButtons("label='Show '+NAME").buttons;
		assert.equal(withLabel.textContent, "Show x");
		assert.equal(withLabel.getAttribute("aria-label"), null);
	});
});

/*****************************************************************************************************
 * Command mimic: executes the commands of a previous query again, and can remove some of them.
 *****************************************************************************************************/
describe("mimic", () => {

	//================================================================
	// If there is no previous query, or none with the given name, a message explains
	// the mistake.
	//================================================================
	it("mimic without an earlier result", () => {
		assert.match(new CFWQuery("| mimic").execute().messages[0].message, /no earlier result/);
		assert.match(new CFWQuery("| source empty; | mimic name='unknown'").execute().messages[0].message, /'unknown'/);
	});

	//================================================================
	// Without parameters the previous query is repeated, so both results are the
	// same.
	//================================================================
	it("mimic executes the previous query again", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload[0].records, PEOPLE.slice(0, 2));
		assert.deepEqual(result.payload[1].records, PEOPLE.slice(0, 2));
	});

	//================================================================
	// The command mimic itself is never repeated. The third query therefore has
	// nothing to execute and returns no records.
	//================================================================
	it("mimic of a query that only has the command mimic: there is nothing left to execute", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic ; | mimic").data(PEOPLE).execute();
		assert.equal(result.success, true);
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 2, 0]);
	});

	//================================================================
	// Removing the last command of the copied query must work, here the result is
	// not limited anymore.
	//================================================================
	it("mimic removes the last command", () => {
		const result = new CFWQuery("| source direct | top 2 ; | mimic remove=['top']").data(PEOPLE).execute();
		assert.deepEqual(result.messages, []);
		assert.deepEqual(result.payload.map(payload => payload.records.length), [2, 5]);
	});

	//================================================================
	// The copied query keeps other columns than the original one. The columns of the
	// first query must not appear in the second result.
	//================================================================
	it("mimic with another keep: only the kept columns are displayed", () => {
		//-------------------------------------------
		// Execute Queries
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

		//-------------------------------------------
		// Check Result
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

		//-------------------------------------------
		// Check Page
		const tables = [...page.target.querySelectorAll("table")].map(table => [...table.querySelectorAll("thead th")].map(cell => cell.textContent));
		assert.deepEqual(tables, [["TIME", "LOCATION", "CUSTOM"], ["CUSTOM", "VALUE"]]);
		assert.doesNotMatch(page.target.textContent, /undefined/);
	});
});

/*****************************************************************************************************
 * Command stored: executes a query that is saved by the website and is loaded with the hook
 * 'storedQuery'.
 *****************************************************************************************************/
describe("stored", () => {

	afterEach(() => CFWQuery.setHooks({ storedQuery: null }));

	//================================================================
	// The query is found by its ID. The parameters replace the default values of the
	// stored query.
	//================================================================
	it("stored queries, with parameters", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 7) ? "| paramdefaults n=1 | source random records=param(n)" : null });
		assert.equal(getRecords("| stored query={id: 7, name: 'x'}").length, 1);
		assert.equal(getRecords("| stored query=7 params={n: 4}").length, 4);
	});

	//================================================================
	// The parameters of a stored query must not change the parameters of the query
	// that uses it, neither before nor after.
	//================================================================
	it("stored queries: the parameters are only for the stored query", () => {
		CFWQuery.setHooks({ storedQuery: () => "| paramdefaults other='default' | set INNER=param(n) OTHER=param(other) OUTER=param(x)" });
		const query = new CFWQuery("| source empty | set BEFORE=param(n) | stored query=1 params={n: 'inner'} | set AFTER=param(n) LEAKED=param(other)")
				.param("n", "outer").param("x", "visible");
		assert.deepEqual(getRecords(query), [{ BEFORE: "outer", INNER: "inner", OTHER: "default", OUTER: "visible", AFTER: "outer", LEAKED: null }]);
	});

	//================================================================
	// An unknown ID creates an error message with this ID.
	//================================================================
	it("stored queries: an ID that does not exist", () => {
		CFWQuery.setHooks({ storedQuery: () => null });
		const result = new CFWQuery("| source empty | stored query=99").execute();
		assert.ok(result.messages.some(({ type, message }) => type === "ERROR" && /ID '99' could not be found/.test(message)), JSON.stringify(result.messages));
	});

	//================================================================
	// The parameter remove leaves out commands of the stored query, even if none is
	// left.
	//================================================================
	it("stored queries: remove the only or the last command", () => {
		CFWQuery.setHooks({ storedQuery: id => (id === 1) ? "| source random records=5" : "| source random records=5 | top 2" });
		assert.deepEqual(getRecords("| source empty | set A=1 | stored query=1 remove=['source']"), [{ A: 1 }]);
		assert.equal(getRecords("| stored query=2").length, 2);
		assert.equal(getRecords("| stored query=2 remove=['top']").length, 5);
		assert.equal(getRecords("| stored query=2 remove=['top', 'source']").length, 0);
	});
});

/*****************************************************************************************************
 * Command parsecsv: replaces text with CSV in a field by objects with the values.
 *****************************************************************************************************/
describe("parsecsv", () => {

	const parse = (rows, parameters = "X") => getRecords(new CFWQuery("| source direct | parsecsv "+parameters).data(rows.map(row => (typeof row === "string") ? { X: row } : row)));

	//================================================================
	// Executes all examples of the manual page and compares the records with the
	// results that are described there.
	//================================================================
	it("the examples of the manual have the expected results", () => {
		//-------------------------------------------
		// Get the queries of the examples
		const queries = [];
		const element = createPage().CFWQuery.CFWQueryManual.createPage("COMMAND", "parsecsv", query => queries.push(query))[0];
		for(const button of element.querySelectorAll(".cfwq-try")) { button.click(); }

		//-------------------------------------------
		// Expected Records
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

		//-------------------------------------------
		// Execute Queries
		assert.equal(queries.length, expected.length);
		queries.forEach((query, index) => assert.deepEqual(getRecords(query), expected[index], query));
	});

	//================================================================
	// The first record contains the names and is removed from the result. Other
	// fields are not changed.
	//================================================================
	it("the first record is the header, other fields stay the same", () => {
		assert.deepEqual(parse([{ X: "A,B", ID: 0 }, { X: "1,2", ID: 1 }, { X: "3,4", ID: 2 }]), [{ X: { A: "1", B: "2" }, ID: 1 }, { X: { A: "3", B: "4" }, ID: 2 }]);
		assert.deepEqual(parse(["A,B"]), []);
	});

	//================================================================
	// The names can be defined by a parameter, so that every record contains values.
	// The separator can have multiple characters.
	//================================================================
	it("parameters header and separator, in any order", () => {
		const expected = [{ X: { A: "1", B: "2,5" } }, { X: { A: "3", B: "4" } }];
		assert.deepEqual(parse(["1;2,5", "3;4"], "X separator=';' header='A;B'"), expected);
		assert.deepEqual(parse(["1;2,5", "3;4"], "header='A;B' separator=';' X"), expected);
		assert.deepEqual(parse(["1<>2,5", "3 <> 4"], "X separator='<>' header='A<>B'"), expected);
		// a blank header is ignored
		assert.deepEqual(parse(["A,B", "3,4"], "X header=' '"), [{ X: { A: "3", B: "4" } }]);
	});

	//================================================================
	// Values in quotes can contain the separator. Missing values are null,
	// additional ones are ignored, and JSON is parsed.
	//================================================================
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

	//================================================================
	// A text with several lines becomes an array of objects. Without the parameter
	// header, the first line contains the names.
	//================================================================
	it("multiple lines are an array, with their own header or with the parameter", () => {
		assert.deepEqual(parse(["A,B\n1,2\n3,4", "C\n5"]), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { C: "5" } }]);
		assert.deepEqual(parse(["1,2\r\n3,4", "5,6"], "X header='A,B'"), [{ X: [{ A: "1", B: "2" }, { A: "3", B: "4" }] }, { X: { A: "5", B: "6" } }]);
	});

	//================================================================
	// Other values than text stay as they are, and records without the field are not
	// changed.
	//================================================================
	it("values that are not text, empty or missing", () => {
		assert.deepEqual(parse(["A", { X: 42 }, { X: null }, { X: "" }, { Y: 1 }]), [{ X: 42 }, { X: null }, { X: {} }, { Y: 1 }]);
	});

	//================================================================
	// Several fields can be parsed at once. The first record is the header for all
	// of them, and is only removed once.
	//================================================================
	it("multiple fields: every field has its own header, only one record is removed for them", () => {
		const rows = [{ X: "A", Y: "B,C" }, { X: "1", Y: "2,3" }, { X: "4", Y: "5,6" }];
		assert.deepEqual(parse(rows, "X Y"), [{ X: { A: "1" }, Y: { B: "2", C: "3" } }, { X: { A: "4" }, Y: { B: "5", C: "6" } }]);
		assert.deepEqual(parse(rows, "[X, Y]"), parse(rows, "X, Y"));
	});

	//================================================================
	// Unknown parameters and a missing header have to be explained by a message.
	//================================================================
	it("mistakes create a clear message", () => {
		const getMessages = (query, data) => new CFWQuery(query).data(data).execute().messages.map(({ message }) => message).join();
		assert.match(getMessages("| source direct | parsecsv X unknown=1", [{ X: "A" }]), /parsecsv: unknown parameter 'unknown'/);
		assert.match(getMessages("| source direct | parsecsv X", [{ Y: "no header" }, { X: "1,2" }]), /parsecsv: there is no header for the field 'X'/);
	});

	//================================================================
	// A source without any record must not create an error.
	//================================================================
	it("parsecsv and other commands without any records", () => {
		assert.deepEqual(getRecords("| source empty records=0 | parsecsv X"), []);
	});

	//================================================================
	// Text cannot be split without a separator. There has to be a message instead of
	// an endless loop.
	//================================================================
	it("an empty separator for CSV is a mistake", () => {
		const result = new CFWQuery("| source empty | set X='A,B' | parsecsv X separator=''").execute();
		assert.ok(result.messages.some(({ message }) => /separator for CSV data must not be empty/.test(message)), JSON.stringify(result.messages));
	});
});

/*****************************************************************************************************
 * Commands that work with the results of previous queries. The command resultremove without names
 * has to remove all of them. The Java original iterates over the list it removes from, see
 * docs/PORTING.md.
 *****************************************************************************************************/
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
		//================================================================
		// Tested with a different number of previous results, only the last one may be
		// left.
		//================================================================
		it("resultremove without names removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultremove");
			assert.deepEqual(names(payload), ["last"]);
			assert.deepEqual(payload[0].records, [{ R: "last" }]);
		});
	}

	//================================================================
	// Only removes the result with this name, all others stay in the same order.
	//================================================================
	it("resultremove with one name", () => {
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove 'r2'")), ["r1", "r3", "last"]);
	});

	//================================================================
	// Removes results that are next to each other. The names can be listed or be in
	// an array.
	//================================================================
	it("resultremove with multiple names, neighbours included", () => {
		assert.deepEqual(names(execute(createResults(4)+LAST+" | resultremove 'r1' 'r2' 'r4'")), ["r3", "last"]);
		assert.deepEqual(names(execute(createResults(3)+LAST+" | resultremove ['r1', 'r2', 'r3']")), ["last"]);
	});

	//================================================================
	// A name that does not exist is not a mistake, nothing is removed.
	//================================================================
	it("resultremove ignores names that do not exist", () => {
		assert.deepEqual(names(execute(createResults(2)+LAST+" | resultremove 'unknown'")), ["r1", "r2", "last"]);
	});

	for(const count of [1, 2, 3]) {
		//================================================================
		// Adds the records of all previous results to the current one, and removes the
		// previous results.
		//================================================================
		it("resultconcat merges and removes all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultconcat");
			assert.deepEqual(names(payload), ["last"]);
			assert.equal(payload[0].records.length, count + 1);
		});

		//================================================================
		// Copies the records of all previous results, but does not remove them.
		//================================================================
		it("resultcopy keeps all of "+count+" previous result(s)", () => {
			const payload = execute(createResults(count)+LAST+" | resultcopy");
			assert.equal(payload.length, count + 1);
			assert.equal(payload.at(-1).records.length, count + 1);
		});
	}

	//================================================================
	// Both commands work with the last two results. Results before them must not be
	// removed.
	//================================================================
	it("resultjoin and resultcompare only remove the two results they use", () => {
		const joined = execute(createResults(4)+"| metadata name='last' | resultjoin on=(R==R)");
		assert.deepEqual(names(joined), ["r1", "r2", "last"]);

		const compared = execute(createResults(4)+"| metadata name='last' | resultcompare by=[R]");
		assert.deepEqual(names(compared), ["r1", "r2", "last"]);
	});
});

/*****************************************************************************************************
 * Combinations of multiple commands: the columns that are displayed always have to be the fields
 * that are in the records.
 *****************************************************************************************************/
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
		//================================================================
		// Executes one of the queries from the list above. It compares the detected
		// fields with the expected ones, and with those in the records.
		//================================================================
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

/*****************************************************************************************************
 * Defects of the original that are kept, because a change would change the results of existing
 * queries. These tests do not say that the behaviour is good: they make sure that docs/PORTING.md is
 * correct.
 *****************************************************************************************************/
describe("defects of the Java original that are kept: commands", () => {

	const getCrates = (values, settings) => getRecords(new CFWQuery("| source direct | crates by=V "+settings).data(values.map(V => ({ V })))).map(record => record.CRATE);

	//================================================================
	// The value 10.5 is higher than the first range and lower than the second one,
	// so it ends in the last crate.
	//================================================================
	it("crates type=number: values between two ranges end in the last crate", () => {
		assert.deepEqual(getCrates([10, 10.5, 11], "type=number step=10"), ["0 - 10", ">= 9991", "11 - 20"]);
	});

	//================================================================
	// Values that do not start with a letter should be in the crate 'Other'. This
	// only works if the alphabet can be divided by the step.
	//================================================================
	it("crates type=alpha: other values get the last range if the step does not divide 26", () => {
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=10"), ["A - J", "U - Z", "U - Z"]);
		assert.deepEqual(getCrates(["Anna", "Zoe", "9x"], "type=alpha step=13"), ["A - M", "N - Z", "Other"]);
	});

	//================================================================
	// If a group has no values at all, its records are in the result twice.
	//================================================================
	it("changepoint and decompose: records of a group that only has null values are returned twice", () => {
		const data = [{ N: 1, V: null }, { N: 2, V: null }];
		for(const command of ["changepoint", "decompose"]) {
			assert.deepEqual(getRecords(new CFWQuery("| source direct | "+command+" field=V").data(data)).map(record => record.N), [1, 2, 1, 2], command);
		}
	});
});
