/**************************************************************************************************************
 * The command remove: removes the specified fields from the records.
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
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandRemove extends CFWQueryCommand {

	static NAME = "remove";
	static TAGS = ["format"];
	static SUMMARY = "Removes the specified fields from the records.";
	static SYNTAX = this.NAME+" <fieldname> [, <fieldname>, <fieldname>...]";
	static SYNTAX_DETAILS = "<p><b>fieldname:&nbsp;</b> Names of the fields that should be removed.</p>";

	parts = null;

	fieldnames = new ArrayList();

	areFieldnamesRemoved = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames

		if(parts.size() === 0) {
			throw new ParseException(CFWQueryCommandRemove.NAME+": please specify at least one fieldname.", -1);
		}

		this.parts = parts;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).asString();

			}else if(part instanceof QueryPartArray) {
				const array = part;

				for(const element of array.asArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.fieldnames.add(element.asString());
					}
				}

			}else {
				const value = part.determineValue(null);
				if(value.isJsonArray()) {
					this.fieldnames.addAll(value.getAsStringArray());
				}else if(!value.isNull()) {
					this.fieldnames.add(value.asString());
				}
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//-----------------------------
		// Do this here to support if/else commands
		if(!this.inQueue.isEmpty()) {
			if(!this.areFieldnamesRemoved) {
				for(const fieldname of this.fieldnames) {
					this.fieldnameRemove(fieldname);
				}
				this.areFieldnamesRemoved = true;
			}
		}

		//-----------------------------
		// Do the removing
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			for(const fieldname of this.fieldnames) {
				record.remove(fieldname);
			}

			this.outQueue.add(record);
		}

		this.setDoneIfPreviousDone();

	}
}
