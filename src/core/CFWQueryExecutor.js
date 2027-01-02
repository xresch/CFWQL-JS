/**************************************************************************************************************
 * The Class used to execute CFWQL queries.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField, FieldFormatterName } from "../commands/CFWQueryCommandFormatField.js";
import { CFWQueryCommandMetadata } from "../commands/CFWQueryCommandMetadata.js";
import { CFWQueryCommandParamDefaults } from "../commands/CFWQueryCommandParamDefaults.js";
import { CFWQueryContext } from "./CFWQueryContext.js";
import { CFWQueryResult } from "./CFWQueryResult.js";
import { CFWQueryResultList } from "./CFWQueryResultList.js";
import { FeatureQuery } from "./FeatureQuery.js";
import { CFWQueryParser } from "../parse/CFWQueryParser.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { PipelineAction } from "../pipeline/PipelineAction.js";
import { Steps } from "../pipeline/Steps.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { MessageType } from "../runtime/cfw/CFWMessages.js";
import { CFWTimeframe } from "../runtime/ported/CFWTimeframe.js";
import { CFWParameter } from "../runtime/cfw/CFWParameter.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { IndexOutOfBoundsException, NumberFormatException, OutOfMemoryError, ParseException } from "../runtime/java/JavaExceptions.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";
import { System } from "../runtime/java/JavaUtils.js";

/**************************************************************************************************************
 * Last action of every query, collects the records.
 * (An anonymous class in the Java original.)
 *
 **************************************************************************************************************/
class ResultSinkAction extends PipelineAction {

	/***********************************************************************************************
	 * @param target the list or the queue to write the records to
	 ***********************************************************************************************/
	constructor(target) {
		super();
		this.target = target;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {
		const inQueue = this.getInQueue();

		while(!inQueue.isEmpty()) {
			this.target.add(inQueue.poll());
		}

		this.setDoneIfPreviousDone();
	}
}

export class CFWQueryExecutor {

	static logger = CFWLog.getLogger(CFWQueryExecutor.name);

	_checkPermissions = true;

	// set to true if a query could not be parsed
	_hasParseError = false;

	parser = null;

	/****************************************************************
	 * Enable or disable if the users permissions should be
	 * verified or not.
	 ****************************************************************/
	checkPermissions(checkPermissions) {
		this._checkPermissions = checkPermissions;
		return this;
	}

	/****************************************************************
	 * Returns true if the last query could not be parsed.
	 ****************************************************************/
	hasParseError() {
		return this._hasParseError;
	}

	/****************************************************************
	 * Parses the query string and executes all queries.
	 * Returns a Json Array containing the Query Results, or null in
	 * case of errors.
	 * Takes the max execution time from the in-app configuration for
	 * limiting query execution time.
	 *
	 * This method can be called in one of the following ways:
	 *   - parseAndExecuteAll(queryString, earliest, latest, timezoneOffsetMinutes, paramObject)
	 *   - parseAndExecuteAll(queryString, timeframe, paramObject)
	 *   - parseAndExecuteAll(baseQueryContext, queryString, initialQueue, resultQueue),
	 *     see parseAndExecuteWithContext()
	 *
	 * The page does not react until the result is there. To avoid this,
	 * use executeSteps() with the same parameters and Steps.executeAsync().
	 *
	 * @params queryString the query to execute
	 * @param earliest time in epoch millis
	 * @param latest time in epoch millis
	 * @param timeframe the CFWTimeframe for the execution
	 * @param timezoneOffsetMinutes offset for the clients time zone, null for the one of the browser.
	 * You can use CFWTimeframe with data from browser, or the following
	 * in javascript to get this value:
	 * 		var timeZoneOffset = new Date().getTimezoneOffset();
	 * @param paramObject (optional) the parameters for the execution, like:
	 * 	{
	 *  	"paramName1": "value1",
	 *  	"paramName2": "value2",
	 *  	...
	 *  }
	 *
	 ****************************************************************/
	parseAndExecuteAll(...args) { return Steps.execute(this.executeSteps(...args)); }

	/****************************************************************
	 * See parseAndExecuteAll().
	 ****************************************************************/
	*executeSteps(...args) {

		//--------------------------------
		// Variant with existing Context
		if(args[0] instanceof CFWQueryContext) {
			const [baseQueryContext, queryString, initialQueue, resultQueue] = args;
			return yield* this.parseAndExecuteWithContext(baseQueryContext, queryString, initialQueue, resultQueue);
		}

		//--------------------------------
		// Variant with Timeframe
		if(args[1] instanceof CFWTimeframe) {
			const [queryString, timeframe, parametersObject] = args;
			return yield* this.executeSteps(
					  queryString
					, timeframe.getEarliest()
					, timeframe.getLatest()
					, timeframe.getClientTimezoneOffset()
					, parametersObject
					);
		}

		//--------------------------------
		// Variant with earliest and latest
		const [queryString, earliest, latest, timezoneOffsetMinutes, parametersObject = null] = args;

		const baseQueryContext = new CFWQueryContext();
		baseQueryContext.setEarliest(earliest);
		baseQueryContext.setLatest(latest);
		baseQueryContext.setTimezoneOffsetMinutes(timezoneOffsetMinutes);
		baseQueryContext.checkPermissions(this._checkPermissions);

		const finalQuery = this.applyParameters(queryString, parametersObject, baseQueryContext);

		return yield* this.parseAndExecuteWithContext(baseQueryContext, finalQuery, null, null);

	}

	/****************************************************************************************
	 * Applies user and command parameters to parameter placeholders "$paramName$".
	 *
	 * @params queryString the query to execute
	 * @param paramObject the parameters for the execution, like:
	 * 	{
	 *  	"paramName1": "value1",
	 *  	"paramName2": "value2",
	 *  	...
	 *  }
	 *
	 ****************************************************************************************/
	applyParameters(queryString, parametersObject, baseQueryContext) {

		baseQueryContext.setParameters(parametersObject);

		//=========================================================
		// Apply User Parameters to parameter placeholders $...$
		let finalQuery = CFWParameter.substituteInString(queryString, parametersObject, false);

		//=========================================================
		// Apply Default Parameters to parameter placeholders $...$
		const parser = new CFWQueryParser(finalQuery, false);
		try {

			//-----------------------------------
			// Get Parameter Commands
			const commands = parser.parseQuerySpecificCommands(
					  CFWQueryCommandParamDefaults.COMMAND_NAME
					, CFWQueryCommandParamDefaults.COMMAND_NAME_ALIAS
				);

			//-----------------------------------
			// Create List of Param Values
			const defaultParamsObject = new JsonObject();
			for(const command of commands) {
				const parts = command.getQueryParts();
				for(const part of parts) {
					if(part instanceof QueryPartAssignment) {
						const assignment = part;

						const paramName = assignment.getLeftSideAsString(null);
						let paramValue = assignment.getRightSide().getOriginalQueryText();
						paramValue = JavaRegex.replaceAll(paramValue, "^[\"'`]|[\"'`]$", "");
						defaultParamsObject.addProperty(paramName, paramValue);
					}
				}
			}

			//-----------------------------------
			// Substitute Parameters
			finalQuery = CFWParameter.substituteInString(finalQuery, defaultParamsObject, false);

		}catch(e) {
			new CFWLog(CFWQueryExecutor.logger).severe("Error while parsing parameter commands:"+e.message, e);
			this.parserDebugState(baseQueryContext, parser);
			return finalQuery;
		}

		return finalQuery;
	}

	/****************************************************************************************
	 * Parses the query string and executes all queries.
	 * Returns a Json Array containing the Query Results, or null in
	 * case of errors.
	 * Takes the max execution time from the in-app configuration for
	 * limiting query execution time.
	 * If both initialQueue and resultQueue are defined, modifications of baseQueryContext will be
	 * written to the original context, not to a clone(needed for command 'mimic').
	 *
	 * @params baseQueryContext the context used for executing the query
	 * @params queryString the query to execute
	 * @params initialQueue (optional) the initial queue that should be passed to the first command of the query
	 * @params resultQueue (optional) the queue where the results should be written to.
	 * 		   If this is null, the results are written to the returned CFWQueryResultList.
	 * 		   If this is set, results will be written to the resultQueue.
	 ****************************************************************************************/
	*parseAndExecuteWithContext(baseQueryContext, queryString, initialQueue, resultQueue) {

		//--------------------------------
		// Define Context
		let cloneContext = true;
		if(initialQueue != null && resultQueue != null) {
			cloneContext = false;
		}

		const queryList = this.parseQuery(queryString, baseQueryContext, cloneContext);
		if(queryList == null) {
			this._hasParseError = true;
			return baseQueryContext.getResultList();
		}else {
			const result = yield* this.executeAll(queryList, initialQueue, resultQueue);
			return  result;
		}
	}
	/****************************************************************************************
	 * Parses the query string and executes all queries.
	 * Returns a Json Array containing the Query Results, or null in
	 * case of errors.
	 * Takes the max execution time from the in-app configuration for
	 * limiting query execution time.
	 * If both initialQueue and resultQueue are defined, modifications of baseQueryContext will be
	 * written to the original context, not to a clone(needed for command 'mimic').
	 *
	 * @params queryList the queries to execute in order.
	 * @params initialQueue (optional) the initial queue that should be passed to the first command of the query
	 * @params resultQueue (optional) the queue where the results should be written to.
	 * 		   If this is null, the results are written to the returned CFWQueryResultList.
	 * 		   If this is set, results will be written to the resultQueue.
	 ****************************************************************************************/
	*executeAll(queryList, initialQueue, resultQueue) {


		//============================================
		// Handle Empty List
		if(queryList.isEmpty()) {
			return new CFWQueryResultList();
		}

		//============================================
		// Get Result List
		const resultArray = queryList.get(0).getContext().getResultList();

		//============================================
		// Add Trace Result
		if(this.parser.isTracingEnabled()) { resultArray.addResult(this.parser.getTraceAsQueryResult()); }
		if(this.parser.isTrackPartsEnabled()) { resultArray.addResult(this.parser.getPartsAsQueryResult()); }
		if(this.parser.isTrackTokensEnabled()) { resultArray.addResult(this.parser.getTokensAsQueryResult()); }

		//======================================
		// Set initial Queue
		if(initialQueue != null && !queryList.isEmpty()) {
			const firstQuery = queryList.get(0);
			const commands = firstQuery.getCopyOfCommandList();
			if(!commands.isEmpty()) {
				const firstCommand = commands.get(0);
				firstCommand.setInQueue(initialQueue);
			}
		}

		//======================================
		// Iterate All Queries
		for(const query of queryList) {

			//--------------------------------
			// Check Limits
			if(query.isSourceLimitReached()) { continue; }
			if(query.isCommandLimitReached()) { continue; }

			//--------------------------------
			// Add Result Sink
			//JsonArray results = new JsonArray();
			const results = new ArrayList();
			const queryContext = query.getContext();

			query.add(new ResultSinkAction(resultQueue == null ? results : resultQueue));

			//--------------------------------
			// Execute query and Wait for Complete
			let startMillis;
			let execMillis = -1;
			try {
				startMillis = System.currentTimeMillis();
				const maxExecTime = CFW.DB.Config.getConfigAsLong(FeatureQuery.CONFIG_CATEGORY, FeatureQuery.CONFIG_QUERY_EXEC_LIMIT);
				yield* query.executeSteps(maxExecTime);

				execMillis = System.currentTimeMillis() - startMillis;
			}catch(e) {
				queryContext.addMessage(MessageType.ERROR, "Query ran into an issue:"+e.message);
			}

			//--------------------------------
			// Create Response
			if(resultQueue == null) {

				const queryResult = new CFWQueryResult(queryContext);
				queryResult.setExecTimeMillis(execMillis);
				queryResult.setRecords(results);

				resultArray.addResult(queryResult);

			}

		}

		//============================================
		// Remove Unwanted Results
		if(resultQueue == null) {
			const noConcurrentModificationClone = new ArrayList();
			noConcurrentModificationClone.addAll(resultArray.getResultList());
			for(const result of noConcurrentModificationClone) {

				let keepResult = true;
				//----------------------------------
				// Check is Template
				const metadata = result.getMetadata();
				if(result.isMetadataValueTrue(CFWQueryCommandMetadata.META_PROPERTY_TEMPLATE)){
					 keepResult = false;
				}

				if(!keepResult) {
					resultArray.removeResult(result);
				}
			}
		}

		return resultArray;
	}

	/****************************************************************************************
	 * Parses the query string and handles exceptions.
	 * If an exception occurs, this method returns null and writes a debug result to the
	 * given CFWQueryContext.
	 * Use the following in case you want to access the debug result:
	 * <pre><code>	if(queryList == null) {
		return baseQueryContext.getResultList();
	}
	 * </code></pre>
	 ****************************************************************************************/
	parseQuery(queryString, baseQueryContext, cloneContext) {
		//======================================
		// Parse The Query
		let queryList = new ArrayList();
		this.parser = new CFWQueryParser(queryString, this._checkPermissions, baseQueryContext, cloneContext);

		try {
			queryList = this.parser.parse();

		}catch(e) {
			if(e instanceof NumberFormatException) {
				new CFWLog(CFWQueryExecutor.logger).severe("Error Parsing a number:"+e.message, e);
				this.parserDebugState(baseQueryContext, this.parser);
				return null;
			}else if(e instanceof ParseException) {
				CFW.Messages.addErrorMessage(e.message);
				this.parserDebugState(baseQueryContext, this.parser);
				return null;
			}else if(e instanceof OutOfMemoryError) {
				// should not happen again
				new CFWLog(CFWQueryExecutor.logger).severe("Out of memory while parsing query. Please check your syntax.", e);
				this.parserDebugState(baseQueryContext, this.parser);
				return null;
			}else if(e instanceof IndexOutOfBoundsException) {
				new CFWLog(CFWQueryExecutor.logger).severe("Query Parsing: "+e.message, e);
				this.parserDebugState(baseQueryContext, this.parser);
				return null;
			}else {
				new CFWLog(CFWQueryExecutor.logger).severe("Unexpected error when parsing the query: "+e.message, e);
				this.parserDebugState(baseQueryContext, this.parser);
				return null;
			}
		}
		return queryList;
	}


	parserDebugState(baseQueryContext, parser) {

		const resultArray = baseQueryContext.getResultList();

		//============================================
		// Add Trace Result
		if(parser.isTracingEnabled()) { resultArray.addResult(parser.getTraceAsQueryResult()); }
		if(parser.isTrackPartsEnabled()) { resultArray.addResult(parser.getPartsAsQueryResult()); }
		if(parser.isTrackTokensEnabled()) { resultArray.addResult(parser.getTokensAsQueryResult()); }

		//============================================
		// Add Debug info
		const detectedFields = new JsonArray();
		detectedFields.add("KEY");
		detectedFields.add("VALUE");

		const debugState = new CFWQueryResult(new CFWQueryContext())
					.setRecords(parser.getParserState())
					.setDetectedFields(detectedFields);

		resultArray.addResult(debugState);

		//============================================
		// Add Formatting
		debugState.getDisplaySettings().addProperty("download", true);
		try {
			CFWQueryCommandFormatField.addFormatterByName(debugState.getQueryContext(), "VALUE", FieldFormatterName.WHITESPACE.toString());

		}catch(e) {
			if(e instanceof ParseException) {
				new CFWLog(CFWQueryExecutor.logger).severe("Error while creating debug output: "+e.message, e);
			}else {
				throw e;
			}
		}

		return resultArray;
	}

}
