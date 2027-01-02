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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { QueryPartJsonMemberAccess } from "../parse/QueryPartJsonMemberAccess.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandSet extends CFWQueryCommand {

	static COMMAND_NAME = "set";

	fieldnames = new ArrayList();
	assignments = new ArrayList();
	assignmentParts = new ArrayList();

	areFieldnamesAdded = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandSet.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		tags.add(_CFWQueryCommon.TAG_CODING);
		return tags;
	}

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
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandSet.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandSet.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
