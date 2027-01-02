/**************************************************************************************************************
 * The command set: sets the value of fields, for example with a calculation.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartJsonMemberAccess } from "../parse/QueryPartJsonMemberAccess.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandSet extends CFWQueryCommand {

	static COMMAND_NAME = "set";
	static TAGS = ["general", "coding"];

	fieldnames = new ArrayList();
	assignments = new ArrayList();
	assignmentParts = new ArrayList();

	areFieldnamesAdded = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Sets the value of a field by evaluating an expression.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandSet.COMMAND_NAME+" <fieldname>=<expression> [<fieldname>=<expression> ...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b>Name of the field to assign the value to.</p>"
			  +"<p><b>expression:&nbsp;</b>Expression to evaluate.</p>"
			  +"</p>"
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
		for(const assignment of this.assignmentParts) {

			//Do not add fieldnames for assignments to json members, for all others do
			if( !(assignment.getLeftSide() instanceof QueryPartJsonMemberAccess) ) {
				this.fieldnames.add(assignment.getLeftSideAsString(null));
			}
			this.assignments.add(assignment);

		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-----------------------------
		// Do this here to support if/else commands
		if(!this.inQueue.isEmpty()) {
			if(!this.areFieldnamesAdded) {
				this.fieldnameAddAll(this.fieldnames);
				this.areFieldnamesAdded = true;
			}
		}

		//-----------------------------
		// Do set
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			if(this.assignments == null || this.assignments.size() === 0) {
				this.outQueue.add(record);
			}else {

				for(const assignment of this.assignments) {
					assignment.assignToJsonObject(record);
				}

				this.outQueue.add(record);
			}
		}

		this.setDoneIfPreviousDone();

	}
}
