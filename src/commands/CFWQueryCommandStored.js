/**************************************************************************************************************
 * The command stored: inserts the commands of a stored query.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandSet } from "./CFWQueryCommandSet.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryExecutor } from "../core/CFWQueryExecutor.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, LinkedBlockingQueue, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalArgumentException, ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandStored extends CFWQueryCommand {

	static COMMAND_NAME = "stored";

	static logger = CFWLog.getLogger(CFWQueryCommandStored.name);

	parts = null;

	fieldsToMove = new ArrayList();
	storedQuery = null;
	params = null;
	commandsToRemove = new ArrayList();

	queuingQueue = new LinkedBlockingQueue();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandStored.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Inserts executes all the commands of the selected stored query in this place.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandStored.COMMAND_NAME+" query=<query> [params=<params>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<ul>"
					+"<li><b>query:&nbsp;</b>The stored query that should be executed (use Ctrl + Space for autocomplete).</li>"
					+"<li><b>params:&nbsp;</b>(Optional)The parameters for the stored query (use Ctrl + Space for autocomplete).</li>"
					+"<li><b>remove:&nbsp;</b>(Optional)Names of commands that should be removed.</li>"
				+"</ul>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandStored.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		this.parts = parts;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		CFW.DB.StoredQuery.autocompleteStoredQuery(result, helper);
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		let queryValue = null;
		//--------------------------------------
		// Iterate Parts
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {
				const assignment = part;
				let assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValue = assignment.determineValue(null);

				if(assignmentName != null) {
					assignmentName = assignmentName.trim().toLowerCase();

					switch(assignmentName) {

						case "query":  queryValue = assignmentValue; break;
						case "params": this.params = assignmentValue.getAsJsonObject();  break;
						case "remove": this.commandsToRemove = assignmentValue.getAsStringArray(); break;

						default: throw new ParseException(CFWQueryCommandStored.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
					}

				}
			}
		}

		//--------------------------------------
		// Get Query ID
		let queryID = null;

		if(queryValue != null) {

			if(queryValue.isJsonObject()) {
				const queryObject = queryValue.getAsJsonObject();

				if(queryObject.has("id")) {
					queryID = queryObject.get("id").getAsInt();
				}else {
					throw new IllegalArgumentException(CFWQueryCommandStored.COMMAND_NAME+": Please specify a query ID.");
				}
			}else if(queryValue.isNumberOrNumberString()) {
				queryID = queryValue.getAsInteger();
			}else {
				throw new IllegalArgumentException(CFWQueryCommandStored.COMMAND_NAME+": Unsupported type for parameter 'query':"+queryValue.type().name());
			}

		}else {
			throw new IllegalArgumentException(CFWQueryCommandStored.COMMAND_NAME+": Please specify a query.");
		}

		//----------------------------------
		// Check Permissions
		// Done for the current query, checks
		// if the user can access the stored query
		const context = this.getParent().getContext();

		if(context.checkPermissions()
		&& ! CFW.DB.StoredQuery.hasUserAccessToStoredQuery(queryID)
		){
			throw new ParseException(CFWQueryCommandStored.COMMAND_NAME + ": You are not allowed to use the specified stored query.", -1);
		}

		//----------------------------------
		// Retrieve the query
		if(queryID != null) {
			this.storedQuery = CFW.DB.StoredQuery.selectByID(queryID);
		}

		//----------------------------------
		// Handle not found, would be a null
		// pointer exception in Java
		if(this.storedQuery == null) {
			throw new IllegalArgumentException(CFWQueryCommandStored.COMMAND_NAME+": The stored query with ID '"+queryID+"' could not be found.");
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	*execute(context) {

		if(this.isPreviousDone()) {

			//=====================================
			// Set Parameters
			// The Java original reads the parameter
			// 'params' but never uses it. They are only
			// for the stored query, the current query
			// gets back it's own ones afterwards.
			const queryContext = this.parent.getContext();
			const originalParameters = queryContext.getParameters();

			if(this.params != null) {
				const storedParameters = originalParameters.deepCopy();
				for(const entry of this.params.entrySet()) {
					storedParameters.add(entry.getKey(), entry.getValue());
				}
				queryContext.setParameters(storedParameters);
			}

			try {
				yield* this.executeStoredQuery(queryContext);
			}finally {
				queryContext.setParameters(originalParameters);
			}

			this.setDone();
		}
	}

	/***********************************************************************************************
	 * Parses and executes the stored query with the records of the current query.
	 ***********************************************************************************************/
	*executeStoredQuery(queryContext) {

		const queryString = this.storedQuery.query();
		const executor = new CFWQueryExecutor();

		const queryList = executor.parseQuery(queryString, queryContext, false);
		if(queryList == null) {
			this.outQueue.addAll(this.inQueue);
		}else {

			//--------------------------
			// Filter Commands
			for(const query of queryList) {
				for(const commandName of this.commandsToRemove) {
					query.removeCommandsByName(commandName);
				}

				// add a set command at the end to have at least one command that reads records
				// else result might be empty if a user executes a query that does not read the records.
				query.addCommand(new CFWQueryCommandSet(query));
			}

			//--------------------------
			// Execute
			yield* executor.executeAll(queryList, this.inQueue, this.outQueue);

		}
	}

}
