/**************************************************************************************************************
 * The command globals: sets global values that are shared between all queries.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandGlobals extends CFWQueryCommand {

	static COMMAND_NAME = "globals";
	static TAGS = ["coding", "general"];

	static logger = CFWLog.getLogger(CFWQueryCommandGlobals.name);

	assignmentParts = new ArrayList();


	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
		this.isManipulativeCommand(false);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandGlobals.COMMAND_NAME, "global"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sets global values which are shared between all query results.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandGlobals.COMMAND_NAME+" <key>=<value> [, <key>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>key:&nbsp;</b>The key of the global.</p>"
			  +"<p><b>value:&nbsp;</b>The value of the global.</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {
		this.addAssignments(parser, parts);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//--------------------------------------
		// Do this here to make the command removable for command 'mimic'
		const globalsObject = this.getParent().getContext().getGlobals();

		for(const assignment of this.assignmentParts) {
			const propertyName = assignment.getLeftSideAsString(null);
			const valuePart = assignment.getRightSide().determineValue(null);
			valuePart.addToJsonObject(propertyName, globalsObject);

		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		// Do nothing, inQueue is the same as outQueue
		this.setDoneIfPreviousDone();

	}
}
