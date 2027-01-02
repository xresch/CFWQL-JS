/**************************************************************************************************************
 * The command formatcss: sets CSS styles for the values of fields.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandFormatCSS extends CFWQueryCommand {

	static NAME = "formatcss";
	static TAGS = ["format"];
	static SUMMARY = "Formats the specified fields with the defined css style.";
	static SYNTAX = this.NAME+" fields=<fields> style=<style>";
	static SYNTAX_DETAILS =
		`<ul>
	<li><b>fields:&nbsp;</b>Array of the fieldnames these display settings should be applied too.</li>
	<li><b>style:&nbsp;</b>The CSS style that should be applied to the field.</li>
</ul>
`;

	displaySettingsParts = new ArrayList();
	fieldsPart = null;
	stylePart = null;
	widthPart = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		//------------------------------------------
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartAssignment) {
				const zePart = currentPart;
				const partName = zePart.getLeftSideAsString(null);

				if((partName.toLowerCase() === "fields")) {
					this.fieldsPart = zePart;
				}else if((partName.toLowerCase() === "style")) {
					this.stylePart = zePart;
				}else {
					this.displaySettingsParts.add(currentPart);
					continue;
				}

			}else {
				parser.failAt(CFWQueryCommandFormatCSS.NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}


	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {
		const fieldnames = this.fieldsPart.determineValue(null).getAsStringArray(); // determineValue(null): do not convert fieldnames to field values
		CFWQueryCommandFormatField.addFormatterByName(this.getQueryContext(), fieldnames, "special");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			const record = this.inQueue.poll();

				//-------------------------------------
				// Get Values
				const fieldnames = this.fieldsPart.determineValue(null).getAsStringArray(); // determineValue(null): do not convert fieldnames to field values

				let style = "";
				if(this.stylePart != null) {
					style = this.stylePart.determineValue(record).asString();
				}


				//-------------------------------------
				// Iterate Fieldnames
				const label = null;
				for(const fieldname of fieldnames) {

					//-------------------------------------
					// Create Label
					if(!record.has(fieldname)) {
						continue;
					}

					//-------------------------------------
					// Create object for Special Formatter
					const specialObject = new JsonObject();

					specialObject.addProp("format", "css");
					specialObject.addProp("style", style);
					specialObject.add("value", record.get(fieldname));

					//-------------------------------------
					// Replace Value
					record.add(fieldname, specialObject);

				}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
