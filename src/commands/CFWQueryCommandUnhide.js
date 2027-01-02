/**************************************************************************************************************
 * The command unhide: displays fields that have been hidden.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandUnhide extends CFWQueryCommand {

	static NAME = "unhide";
	static TAGS = ["format"];
	static SUMMARY = "Unhides the specified fields to show them on the UI.";
	static SYNTAX = this.NAME+" <fieldname> [, <fieldname>, <fieldname>...]";
	static SYNTAX_DETAILS = "<p><b>fieldname:&nbsp;</b> Names of the fields that should be unhidden.</p>";

	parts = null;

	fieldnames = new ArrayList();

	areFieldnamesAdded = false;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames

		if(parts.size() === 0) {
			throw new ParseException(CFWQueryCommandUnhide.NAME+": please specify at least one fieldname.", -1);
		}

		this.parts = parts;

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		for(const part of this.parts) {

			if(part instanceof QueryPartArray) {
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
			if(!this.areFieldnamesAdded) {

				this.fieldnameAddAll(this.fieldnames);
				this.areFieldnamesAdded = true;
			}
		}

		//-----------------------------
		// Give to next command
		// Note: Done like this to support if/else-command
		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());
		}

		this.setDoneIfPreviousDone();

	}
}
