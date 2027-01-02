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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandFormatCSS extends CFWQueryCommand {

	static COMMAND_NAME = "formatcss";

	static logger = CFWLog.getLogger(CFWQueryCommandFormatCSS.name);

	displaySettingsParts = new ArrayList();
	fieldsPart = null;
	stylePart = null;
	widthPart = null;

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
		return [CFWQueryCommandFormatCSS.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_FORMAT);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Formats the specified fields with the defined css style.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatCSS.COMMAND_NAME+" fields=<fields> style=<style>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return `<ul>
	<li><b>fields:&nbsp;</b>Array of the fieldnames these display settings should be applied too.</li>
	<li><b>style:&nbsp;</b>The CSS style that should be applied to the field.</li>
</ul>
`
			;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandFormatCSS.COMMAND_NAME+".html");
	}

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
				parser.throwParseException(CFWQueryCommandFormatCSS.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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
					style = this.stylePart.determineValue(record).getAsString();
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

					specialObject.addProperty("format", "css");
					specialObject.addProperty("style", style);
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
