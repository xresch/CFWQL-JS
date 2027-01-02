/**************************************************************************************************************
 * The command forwardfill: replaces null values with the last value before them.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, LinkedHashMap } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandForwardFill extends CFWQueryCommand {

	static COMMAND_NAME = "forwardfill";
	static TAGS = ["analytics"];

	static logger = CFWLog.getLogger(CFWQueryCommandForwardFill.name);


	groupByFieldnames = new ArrayList();
	groupedRecords = new LinkedHashMap();

	parts = null;

	fieldnames = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Uses forward fill approach to replace null values with the last observed value.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandForwardFill.COMMAND_NAME+" <fieldname> [, <fieldname>, <fieldname>...]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b> Names of the fields that should be forward filled.</p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames

		if(parts.size() === 0) {
			throw new ParseException(CFWQueryCommandForwardFill.COMMAND_NAME+": please specify at least one fieldname.", -1);
		}

		this.parts = parts;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const assignment = part;
				let assignmentName = assignment.getLeftSideAsString(null);
				const assignmentValue = assignment.determineValue(null);

				if(assignmentName != null) {
					assignmentName = assignmentName.trim().toLowerCase();

					if((assignmentName === "by")) {
						const fieldnames = assignmentValue.getAsStringArray();
						this.groupByFieldnames.addAll(fieldnames);
					}else {
						throw new ParseException(CFWQueryCommandForwardFill.COMMAND_NAME+": Unsupported parameter '"+assignmentName+"'", -1);
					}

				}

			}else if(part instanceof QueryPartArray) {
				const array = part;

				for(const element of array.getAsJsonArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.fieldnames.add(element.getAsString());
					}
				}

			}else {
				const value = part.determineValue(null);
				if(value.isJsonArray()) {
					this.fieldnames.addAll(value.getAsStringArray());
				}else if(!value.isNull()) {
					this.fieldnames.add(value.getAsString());
				}
			}
		}

		// The Java original removes the fieldnames here, probably copied from the command "remove".
		// The fields still exist, so the columns have to stay.
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------------
		// Group All Records
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			//----------------------------
			// Create Group String
			const groupID = record.createGroupIDString(this.groupByFieldnames);

			//----------------------------
			// Create and Get Group
			if(!this.groupedRecords.containsKey(groupID)) {
				this.groupedRecords.put(groupID, new ArrayList());
			}

			const group = this.groupedRecords.get(groupID);
			group.add(record);

		}

		//------------------------------------
		// Calculate Values
		if(this.isPreviousDone()) {

			//------------------------------------
			// Iterate the Groups
			for(const group of this.groupedRecords.values()) {

				//------------------------------------
				// Iterate
				this.outQueue.add(group.get(0));
				for(let i = 1 ; i < group.size(); i++) {
					let previousRecord = group.get(i-1);
					const record = group.get(i);

					for(const field of this.fieldnames) {
						if( CFW.JSON.isNull( record.get(field) ) ) {
							record.add(field, previousRecord.get(field) );
						}
					}

					this.outQueue.add(record);

					previousRecord = record;
				}

			}

			this.setDoneIfPreviousDone();
		}
	}
}
