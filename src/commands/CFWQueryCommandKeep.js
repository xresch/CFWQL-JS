/**************************************************************************************************************
 * The command keep: keeps the specified fields and removes all others.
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
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { ParseException } from "../runtime/java/JavaExceptions.js";

export class CFWQueryCommandKeep extends CFWQueryCommand {

	static NAME = "keep";
	static TAGS = ["format", "general"];
	static SUMMARY = "Keeps the specified fields and removes all other.";
	static SYNTAX = this.NAME+" <fieldname> [, <fieldname>, <fieldname>...]";
	static SYNTAX_DETAILS = "<p><b>fieldname:&nbsp;</b> Names of the fields that should be kept.</p>";

	parts = null;

	fieldnames = new ArrayList();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames
		if(parts.size() === 0) {
			throw new ParseException(CFWQueryCommandKeep.NAME+": please specify at least one fieldname.", -1);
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

		this.fieldnameKeep(...this.fieldnames.toArray([]));
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			const newRecord = new JsonObject();
			for(const fieldname of this.fieldnames) {
				if(record.has(fieldname)) {
					newRecord.add(fieldname, record.get(fieldname));
				}
			}

			record.setWrappedObject(newRecord);

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
