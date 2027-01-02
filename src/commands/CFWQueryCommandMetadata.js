/**************************************************************************************************************
 * The command metadata: sets the metadata of the query, for example its name and title.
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

export class CFWQueryCommandMetadata extends CFWQueryCommand {

	static META_PROPERTY_NAME = "name";
	static META_PROPERTY_TEMPLATE = "template";

	static COMMAND_NAME = "metadata";
	static TAGS = ["general", "coding"];

	static logger = CFWLog.getLogger(CFWQueryCommandMetadata.name);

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
		return [CFWQueryCommandMetadata.COMMAND_NAME, "meta"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sets metadata of the query.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandMetadata.COMMAND_NAME+" <key>=<value> [, <key>=<value> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>key:&nbsp;</b>The key of the metadata.</p>"
			  +"<p><b>value:&nbsp;</b>The value of the metadata.</p>"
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
		const metaObject = this.getParent().getContext().getMetadata();

		for(const assignment of this.assignmentParts) {
			const propertyName = assignment.getLeftSideAsString(null);
			const valuePart = assignment.getRightSide().determineValue(null);
			valuePart.addToJsonObject(propertyName, metaObject);

			//--------------------------------------
			// Cancel Execution if Template
			if((propertyName === CFWQueryCommandMetadata.META_PROPERTY_TEMPLATE)
			&& valuePart.isBoolOrBoolString()
			&& valuePart.getAsBoolean() === true) {
				this.getParent().cancelExecution();
			}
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
