/**************************************************************************************************************
 * What is different in a single component compared to the Java original, written by hand. Differences that affect
 * more than one component are in deviations.md. Is used by create-porting.mjs and check-gates.mjs.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
/** Components that needed more than a translation: class name >> what is different */
export const ADAPTED = {
	//--------------------------------
	// Sources
	  CFWQuerySourceText: "New parameter `data` as a second name for `text`"
	, CFWQuerySourceWeb: "XMLHttpRequest instead of a server-side client, synchronous with execute(). CORS applies, only basic authentication, relative URLs are possible"

	//--------------------------------
	// Commands
	, CFWQueryCommandSource: "No separate thread for the source, the records are read before the next command starts"
	, CFWQueryCommandAwait: "Queries are executed one after another, so earlier queries are always completed"
	, CFWQueryCommandBollBands: "The documented default of `period` works, and the bands have the right width for a `period` above 20"
	, CFWQueryCommandChartFields: "Fields given by functions like `fields()` are displayed as charts as well"
	, CFWQueryCommandCrates: "Error message for `type=alpha` with a step below 1"
	, CFWQueryCommandDisplay: "`store` is accepted but has no effect"
	, CFWQueryCommandDisplayFields: "Fields given by functions like `fields()` are formatted as well. Without `visiblefields`, the fields of the records in the cell are shown, not the ones of the main result"
	, CFWQueryCommandFormatQuery: "The parameter `icon` does not exist, the default label is `+`"
	, CFWQueryCommandMimic: "Message if there is no earlier result, works if nothing is left after removing commands"
	, CFWQueryCommandParseCSV: "Ends if there are no records. With multiple fields, only the record with the headers is removed. Message if there is no header"
	, CFWQueryCommandResultRemove: "Without names, all earlier results are removed"
	, CFWQueryCommandStored: "Hook `storedQuery`. `params` is applied, message if the query does not exist"

	//--------------------------------
	// Functions
	, CFWQueryFunctionArraySplit: "A size of 0 or less returns one chunk"
	, CFWQueryFunctionCredentials: "Hook `credentials`"
	, CFWQueryFunctionFileCSV: "Hook `file`. The documented default separator works"
	, CFWQueryFunctionFileExcel: "Hook `excel`"
	, CFWQueryFunctionFileJson: "Hook `file`"
	, CFWQueryFunctionFileString: "Hook `file`"
	, CFWQueryFunctionUserdata: "Hook `user`"
};

/** Methods and constants with a shorter name, so that the file loads faster: name in Java >> name in JavaScript */
export const RENAMED = {
	  addProperty: "addProp"
	, COMMAND_NAME: "NAME"
	, descriptionShort: "summary"
	, descriptionSyntax: "syntax"
	, descriptionSyntaxDetailsHTML: "syntaxDetails"
	, formatterDefinitionArray: "formatterList"
	, FUNCTION_NAME: "NAME"
	, getAsBigDecimal: "asDecimal"
	, getAsBoolean: "asBoolean"
	, getAsInteger: "asInteger"
	, getAsJsonArray: "asArray"
	, getAsJsonObject: "asObject"
	, getAsString: "asString"
	, isBoolOrBoolString: "isBoolLike"
	, isNumberOrNumberString: "isNumeric"
	, newFromJsonElement: "ofJson"
	, supportsAggregation: "canAggregate"
	, throwParseException: "failAt"
};

/** Methods that do not exist in JavaScript: class name >> { method: reason } */
export const REMOVED_METHODS = {
	CFWQueryCommandSource: {
		  setSourceFetchingDone: "only needed for the communication between threads"
		, isSourceCommandInterrupted: "only needed for the communication between threads"
	}
};

/**************************************************************************************************************
 * Queries of the Java tests that had to be changed: test >> list of [text in Java, text in JavaScript].
 *
 * The parameter useUTC replaces useClientTimezone and has the opposite meaning, see deviations.md. Only the
 * parameter is different, the assertions are the same. Every text has to exist exactly once in the test.
 **************************************************************************************************************/
export const CHANGED_QUERIES = {
	  "TestCFWQueryFunctions.testEarliest_and_EarliestSet": [
		  ["formatted=earliest(globals(format))", "formatted=earliest(globals(format), true)"]
		, ['utcTime=earliest("HH:mm:ss", false)', 'utcTime=earliest("HH:mm:ss", true)']
		, ['clientTime=earliest("HH:mm:ss", true)', 'clientTime=earliest("HH:mm:ss")']
		, ['earliest("z / Z / ZZZZ", true)', 'earliest("z / Z / ZZZZ", false)']
	]
	, "TestCFWQueryFunctions.testLatest_and_LatestSet": [
		  ["formatted=latest(globals(format))", "formatted=latest(globals(format), true)"]
		, ['utcTime=latest("HH:mm:ss", false)', 'utcTime=latest("HH:mm:ss", true)']
		, ['clientTime=latest("HH:mm:ss", true)', 'clientTime=latest("HH:mm:ss")']
		, ['latest("z / Z / ZZZZ", true)', 'latest("z / Z / ZZZZ", false)']
	]
	, "TestCFWQueryFunctions.testTimeformat": [
		  ["formatted=timeformat(globals(format), globals(epochMillis))", "formatted=timeformat(globals(format), globals(epochMillis), true)"]
		, ['utcTime=timeformat("HH:mm:ss", globals(epochMillis))', 'utcTime=timeformat("HH:mm:ss", globals(epochMillis), true)']
		, ['clientTime=timeformat("HH:mm:ss", globals(epochMillis), true)', 'clientTime=timeformat("HH:mm:ss", globals(epochMillis))']
		, ['timeformat("z / Z / ZZZZ", globals(epochMillis), true)', 'timeformat("z / Z / ZZZZ", globals(epochMillis), false)']
	]
	, "TestCFWQueryFunctions.testTimeround": [
		  ["timeformat(globals(format), TIME)", "timeformat(globals(format), TIME, true)"]
		, ["timeformat(globals(format), ONE_MIN)", "timeformat(globals(format), ONE_MIN, true)"]
		, ["timeformat(globals(format), FIVE_MIN)", "timeformat(globals(format), FIVE_MIN, true)"]
		, ["timeformat(globals(format), TWO_HOURS)", "timeformat(globals(format), TWO_HOURS, true)"]
		, ["timeformat(globals(format), SEVEN_DAYS)", "timeformat(globals(format), SEVEN_DAYS, true)"]
		, ["timeformat(globals(format), ZE_MONTH)", "timeformat(globals(format), ZE_MONTH, true)"]
	]
	, "TestCFWQueryFunctions.testTimetruncate": [
		  ["with clienttimezone = false", "with useUTC = true"]
		, ["TIME, false)", "TIME, true)"]
		, ["SEC, false)", "SEC, true)"]
		, ["MIN, false)", "MIN, true)"]
		, ["HOUR, false)", "HOUR, true)"]
		, ["DAY, false)", "DAY, true)"]
		, ["MONTH, false)", "MONTH, true)"]
		, ["YEAR, false)", "YEAR, true)"]
	]
};

/**************************************************************************************************************
 * Expected values of the Java tests that had to be changed: test >> list of [field, value in Java, value in
 * JavaScript].
 *
 * The function median() does not round anymore, see deviations.md. These values contain the rounding.
 **************************************************************************************************************/
export const CHANGED_VALUES = {
	  "TestCFWQueryFunctions.testMedian": [
		  ["MEDIAN_ARRAY", "3", "2.5"]
	]
	, "TestCFWQueryFunctions.testMedian_Aggr": [
		  ["MEDIAN_NONULL", "8", "7.5"]
		, ["MEDIAN_NULLS", "7", "6.5"]
		, ["MEDIAN_FLOAT", "3.98", "3.975"]
	]
};
