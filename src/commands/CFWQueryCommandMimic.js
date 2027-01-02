/**************************************************************************************************************
 * The command mimic: repeats the commands of a previous query.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandGlobals } from "./CFWQueryCommandGlobals.js";
import { CFWQueryCommandMetadata } from "./CFWQueryCommandMetadata.js";
import { CFWQueryCommandSet } from "./CFWQueryCommandSet.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryExecutor } from "../core/CFWQueryExecutor.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { IllegalStateException, ParseException } from "../runtime/java/JavaExceptions.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQueryCommandMimic extends CFWQueryCommand {

	static COMMAND_NAME = "mimic";

	static logger = CFWLog.getLogger(CFWQueryCommandMimic.name);

	assignmentParts = new ArrayList();

	queryName = null;
	commandsToRemove = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		this.commandsToRemove.add(CFWQueryCommandMetadata.COMMAND_NAME);
		this.commandsToRemove.add(CFWQueryCommandGlobals.COMMAND_NAME);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandMimic.COMMAND_NAME];
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Mimics the behavior of another query.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMimic.COMMAND_NAME+" name=<queryName> remove=<commandNames>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			  "<p><b>queryName:&nbsp;</b>(Optional) Name of the query to be mimicked. Names are set with metadata command. If none is given, the query preceeding this one is used.</p>"
			+ "<p><b>commandNames:&nbsp;</b>(Optional) String or array of command names to be removed. (Default=['metadata', 'globals'])</p>"
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandMimic.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				this.assignmentParts.add(currentPart);

			}else {
				parser.throwParseException(CFWQueryCommandMimic.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// keep default
	}


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		//------------------------------------------
		// Get Parameters
		for(const assignment of this.assignmentParts) {

			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();
				if		 ((assignmentName === "name")) {		this.queryName = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "remove")) {	this.commandsToRemove = assignmentValue.getAsStringArray(); }

				else {
					throw new ParseException(CFWQueryCommandMimic.COMMAND_NAME+": Unsupported argument.", -1);
				}

			}
		}

		// always remove all mimic commands
		this.commandsToRemove.add("mimic");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	*execute(context) {

		if(this.isPreviousDone()) {

			//=====================================
			// Get Result to Mimic
			let resultToMimic = null;

			if(!Strings.isNullOrEmpty(this.queryName)) {
				//--------------------------
				// Take by name
				resultToMimic = this.parent.getContext().getResultByName(this.queryName);
			}else {
				//--------------------------
				// Take previous
				const resultList = this.parent.getContext().getResultList();
				if(resultList.size() !== 0) {
					resultToMimic = resultList.get(resultList.size()-1);
				}
			}

			//=====================================
			// Execute Mimicry
			if(resultToMimic == null) {
				throw new IllegalStateException(CFWQueryCommandMimic.COMMAND_NAME+": There is no earlier result to mimic"
						+ (Strings.isNullOrEmpty(this.queryName) ? "." : " with the name '"+this.queryName+"'."));
			}

			const queryString = resultToMimic.getQueryContext().getOriginalQueryString();
			const executor = new CFWQueryExecutor();

			const queryList = executor.parseQuery(queryString, this.parent.getContext(), false);
			if(queryList == null) {
				this.parent.cancelExecution();
			}else {

				//--------------------------
				// Filter Commands
				for(const query of queryList) {
					for(const commandName of this.commandsToRemove) {
						query.removeCommandsByName(commandName);
					}

					// add a set command at the end to have at least one command that reads records
					// else result might be empty if a user mimics a query that does not read the records.
					query.addCommand(new CFWQueryCommandSet(query));
				}


				//--------------------------
				// Execute
				yield* executor.executeAll(queryList, this.inQueue, this.outQueue);

			}

			this.setDone();
		}

	}

}
