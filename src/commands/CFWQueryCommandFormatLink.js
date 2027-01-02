/**************************************************************************************************************
 * The command formatlink: shows the values of fields as links.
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
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, HashSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandFormatLink extends CFWQueryCommand {

	static COMMAND_NAME = "formatlink";
	static TAGS = ["format"];

	static logger = CFWLog.getLogger(CFWQueryCommandFormatLink.name);

	assignmentParts = new ArrayList();
	newtabPart = null;
	stylePart = null;

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Formats the specified fields as links.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatLink.COMMAND_NAME+" <fieldname>=<url> [, <fieldname>=<url> ...] newtab=<newtab> style=<style>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldname:&nbsp;</b>The  name of the field that should me made into a link.</p>"
			  +"<p><b>url:&nbsp;</b>The URL that should be opened by the link.</p>"
			  +"<p><b>newtab:&nbsp;</b>Define if the URL should be opened in a new tab (Default:true).</p>"
			  +"<p><b>style:&nbsp;</b>Defines the CSS style for the link (Default:null).</p>"
				;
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

				if((partName.toLowerCase() === "newtab")) {
					this.newtabPart = zePart;
				}else if((partName.toLowerCase() === "style")) {
					this.stylePart = zePart;
				}else {
					this.assignmentParts.add(currentPart);
					continue;
				}

			}else {
				parser.throwParseException(CFWQueryCommandFormatLink.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
			}
		}


	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		const fieldnames = new HashSet();

		for(const assignment of this.assignmentParts) {

			const leftside = assignment.getLeftSide();
			const leftValue = leftside.determineValue(null);

			fieldnames.addAll(leftValue.getAsStringArray());

		}

		CFWQueryCommandFormatField.addFormatterByName(this.getQueryContext(), fieldnames, "special");

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			for(const assignment of this.assignmentParts) {

				//-------------------------------------
				// Get Values
				const fieldnamePart = assignment.getLeftSide();
				const fieldnames = fieldnamePart.determineValue(null).getAsStringArray(); // determineValue(null): do not convert fieldnames to field values
				const url = assignment.getRightSide()
										.determineValue(record)
										.convertFieldnameToFieldvalue(record)
										.getAsString();

				//-------------------------------------
				// Iterate Fieldnames
				let label = null;
				for(const fieldname of fieldnames) {

					//-------------------------------------
					// Create Label
					if(record.has(fieldname)) {
						const field = record.get(fieldname);
						if(field.isJsonPrimitive()) {
							label = CFW.JSON.toString(field);
						}
					}

					if(label == null) {
						label = url;
					}

					//-------------------------------------
					// Create object for Special Formatter
					const specialObject = new JsonObject();
					let newtab = true;
					if(this.newtabPart != null) { newtab = this.newtabPart.determineValue(record).getAsBoolean(); }

					let style = null;
					if(this.stylePart != null) { style = this.stylePart.determineValue(record).getAsString(); }

					specialObject.addProperty("format", "link");
					specialObject.addProperty("label", label);
					specialObject.addProperty("url", url);
					specialObject.addProperty("newtab", newtab);
					specialObject.addProperty("style", style);

					//-------------------------------------
					// Replace Value
					record.add(fieldname, specialObject);

				}

			}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
