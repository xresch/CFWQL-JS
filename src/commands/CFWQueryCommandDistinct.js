/**************************************************************************************************************
 * The command distinct: removes duplicated records, compared by the specified fields.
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
import { ArrayList, HashSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandDistinct extends CFWQueryCommand {

	static NAME = "distinct";
	static TAGS = ["filter"];
	static SUMMARY = "Deduplicates the results by the specified fields.";
	static SYNTAX = this.NAME+" <fieldname> [, <fieldname> ...] [trim=<boolean>]";
	static SYNTAX_DETAILS =
		 "<p><b>fieldname:&nbsp;</b> Names of the fields that should be used for deduplication.</p>"
		+"<p><b>trim:&nbsp;</b> Toogle if the values should be trimmed.(Default: true)</p>";

	fieldnames = new ArrayList();
	dotrimValues = true;
	encounters = new HashSet();

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandDistinct.NAME, "uniq", "dedup"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Fieldnames
		for(const part of parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).asString();
				if(paramName != null && (paramName === "trim")) {
					const paramValue = parameter.getRightSide().determineValue(null);
					if(paramValue.isBoolLike()) {
						this.dotrimValues = paramValue.asBoolean();
					}
				}

			}else if(part instanceof QueryPartArray) {
				const array = part;

				for(const element of array.asArray(null, true)) {

					if(!element.isJsonNull() && element.isJsonPrimitive()) {
						this.fieldnames.add(element.asString());
					}
				}
			}else {
				const value = part.determineValue(null);
				if(!value.isNull()) {
					this.fieldnames.add(value.asString());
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

			let identifier = "";
			for(const field of this.fieldnames) {
				const value = record.convertToString(field);
				identifier += "-"+ (this.dotrimValues ? value.trim() : value);
			}


			if(!this.encounters.contains(identifier)) {
				this.encounters.add(identifier);
				this.outQueue.add(record);
			}
		}
		this.setDoneIfPreviousDone();

	}
}
