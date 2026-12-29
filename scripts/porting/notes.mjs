/**************************************************************************************************************
 * What is different in a single component compared to the Java original, written by hand. Differences that affect
 * more than one component are in deviations.md. Is used by create-porting.mjs and check-gates.mjs.
 *
 * @license MIT-License
 **************************************************************************************************************/

/** Components that needed more than a translation: class name >> what is different */
export const ADAPTED = {
	//--------------------------------
	// Sources
	  CFWQuerySourceText: "New parameter `data` as a second name for `text`"
	, CFWQuerySourceWeb: "Synchronous XMLHttpRequest instead of a server-side client. CORS applies, only basic authentication, relative URLs are possible"

	//--------------------------------
	// Commands
	, CFWQueryCommandSource: "No separate thread for the source, the records are read before the next command starts"
	, CFWQueryCommandAwait: "Queries are executed one after another, so earlier queries are always completed"
	, CFWQueryCommandBollBands: "The documented default of `period` works"
	, CFWQueryCommandChartFields: "Fields given by functions like `fields()` are displayed as charts as well"
	, CFWQueryCommandCrates: "Error message for `type=alpha` with a step below 1"
	, CFWQueryCommandDisplay: "`store` is accepted but has no effect"
	, CFWQueryCommandDisplayFields: "Fields given by functions like `fields()` are formatted as well. Without `visiblefields`, the fields of the records in the cell are shown, not the ones of the main result"
	, CFWQueryCommandFormatQuery: "The default label is `+`, because the default icon is only visible with Font Awesome. Without `label` and `icon`, there is no icon"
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

/** Methods that do not exist in JavaScript: class name >> { method: reason } */
export const REMOVED_METHODS = {
	CFWQueryCommandSource: {
		  setSourceFetchingDone: "only needed for the communication between threads"
		, isSourceCommandInterrupted: "only needed for the communication between threads"
	}
};
