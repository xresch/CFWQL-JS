/**************************************************************************************************************
 * The command undefinedto: sets a value for fields that are missing in a record.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandUndefinedTo extends CFWQueryCommand {

	static NAME = "undefinedto";
	static TAGS = ["general", "coding"];
	static SUMMARY = "Handles undefined values(missing fields) by specifying the value.";
	static SYNTAX = this.NAME+" value=<value> fields=<fieldnames>";
	static SYNTAX_DETAILS =
		 "<ul>"
		+"<li><b>value:&nbsp;</b> The value that should be used instead of undefined.</li>"
		+"<li><b>fieldnames:&nbsp;</b> Names of the fields that should be affected by the command. Affects all if not specified.</li>"
		+"</ul>";

	assignmentParts = new ArrayList();

	replacement = " ";
	fieldnames = new ArrayList();

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandUndefinedTo.NAME, "undefto"];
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
		//------------------------------------------
		// Get Parameters
		for(const assignment of this.assignmentParts) {
			//--------------------------------------------------
			// Resolve Fieldname=Function
			let assignmentName = assignment.getLeftSideAsString(null);
			const assignmentValue = assignment.determineValue(null);

			if(assignmentName != null) {
				assignmentName = assignmentName.trim().toLowerCase();
				if		 ((assignmentName === "value")) {		this.replacement = assignmentValue.asString(); }
				else if	 ((assignmentName === "fields")) {	this.fieldnames =  assignmentValue.getAsStringArray(); }
				else {
					throw new ParseException(CFWQueryCommandUndefinedTo.NAME+": Unsupported parameter: "+assignmentName, -1);
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------
		// Wait until previous is done
		// to have detect all possible fieldnames
		if(this.fieldnames.isEmpty() && !this.isPreviousDone()) {
			return;
		}

		//------------------------------
		// Do Da Thing
		while(this.keepPolling()) {

			const record = this.inQueue.poll();

			if(this.fieldnames.isEmpty()) {
				//-----------------------
				// Check all fields
				const detectedNames = this.getQueryContext().getFinalFieldnames();
				for(const fieldname of detectedNames) {
					if(!record.has(fieldname)) {
						record.addProp(fieldname, this.replacement);
					}
				}
			}else {
				//---------------------------
				// Replace in selected fields
				for(const fieldname of this.fieldnames) {
					if(!record.has(fieldname)) {
						record.addProp(fieldname, this.replacement);
					}
				}
			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
