/**************************************************************************************************************
 * The command nullto: replaces null values with another value.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandNullTo extends CFWQueryCommand {

	static COMMAND_NAME = "nullto";
	static TAGS = ["general", "coding"];

	static logger = CFWLog.getLogger(CFWQueryCommandNullTo.name);

	assignmentParts = new ArrayList();

	replacement = " ";
	fieldnames = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Replaces null values with another value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandNullTo.COMMAND_NAME+" value=<replacement> fields=<fieldnames>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return (
			 "<ul>"
			+"<li><b>replacement:&nbsp;</b> The value that should be used instead of null.</li>"
			+"<li><b>fieldnames:&nbsp;</b> Names of the fields that should be affected by the command. Affects all if not specified.</li>"
			+"</ul>"
		);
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
				if		 ((assignmentName === "value")) {		this.replacement = assignmentValue.getAsString(); }
				else if	 ((assignmentName === "fields")) {	this.fieldnames =  assignmentValue.getAsStringArray(); }
				else {
					throw new ParseException(CFWQueryCommandNullTo.COMMAND_NAME+": Unsupported parameter: "+assignmentName, -1);
				}
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			const newRecord = new JsonObject();

			if(this.fieldnames.isEmpty()) {
				//-----------------------
				// Replace in all fields
				for(const entry of record.entrySet()) {
					if(entry.getValue().isJsonNull()) {
						record.addProperty(entry.getKey(), this.replacement);
					}
				}
			}else {
				//---------------------------
				// Replace in selected fields
				for(const fieldname of this.fieldnames) {
					if( record.has(fieldname)
					&&  record.get(fieldname).isJsonNull() ) {
						record.addProperty(fieldname, this.replacement);
					}
				}
			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
