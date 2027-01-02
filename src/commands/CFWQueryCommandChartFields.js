/**************************************************************************************************************
 * The command chartfields: shows the values of fields as charts, inside of the cells.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommandChart } from "./CFWQueryCommandChart.js";
import { CFWQueryCommandFormatField } from "./CFWQueryCommandFormatField.js";
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { CFWQueryResult } from "../core/CFWQueryResult.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList } from "../runtime/java/JavaCollections.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";

export class CFWQueryCommandChartFields extends CFWQueryCommand {

	static NAME = "chartfields";
	static TAGS = ["format"];
	static SUMMARY = "Formats the specified fields as charts with the defined chart settings.";

	chartSettingsParts = new ArrayList();
	fieldsPart = null;
	heightPart = null;
	widthPart = null;

	/** fields which already got the format in execute() */
	formattedFields = new Set();

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandChartFields.NAME, "formatchart"];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	syntax() {
		return CFWQueryCommandChartFields.NAME+" fields=<fields> height=<height> width=<width> "+CFWQueryCommandChart.DESCIRPTION_SYNTAX;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	syntaxDetails() {
		return JavaRegex.replaceAll(CFWQueryCommandChart.DESCRIPTION_SYNTAX_DETAILS, "<!-- placeholder -->", ` 	<p><b>fields:&nbsp;</b>Array of the fieldnames these display settings should be applied too.</p>
	<p><b>height:&nbsp;</b>(Optional) CSS height attribute to control the size of the display.</p>
	<p><b>width:&nbsp;</b>(Optional) CSS width attribute to control the size of the display.</p>
`)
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

				if((partName.toLowerCase() === "fields")) {
					this.fieldsPart = zePart;
				}else if((partName.toLowerCase() === "height")) {
					this.heightPart = zePart;
				}else if((partName.toLowerCase() === "width")) {
					this.widthPart = zePart;
				}else {
					this.chartSettingsParts.add(currentPart);
					continue;
				}

			}else {
				parser.failAt(CFWQueryCommandChartFields.NAME+": Only parameters(key=value) are allowed.", currentPart);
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

				let height = "100%";
				if(this.heightPart != null) {
					height = this.heightPart.determineValue(record).asString();
				}
				let width = "150px";
				if(this.widthPart != null) {
					width = this.widthPart.determineValue(record).asString();
					if(width.endsWith("%")) {
						this.getQueryContext().addMessageWarning(CFWQueryCommandChartFields.NAME+": percentage values for parameter 'width' are not supported. Using 150px as default.");
						width = "150px";
					}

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

					specialObject.addProp("format", "display");
					specialObject.addProp("height", height);
					specialObject.addProp("width", width);

					//--------------------------------------
					// Create Display Settings
					const result = new CFWQueryResult(this.getQueryContext());
					const displaySettings = new JsonObject();

					//--------------------------------------
					// Copy everything from original, needed for styling stuff etc...
					const originalDisplaySettings = this.getParent().getContext().getDisplaySettings();
					for(const entry of originalDisplaySettings.entrySet()) {
						displaySettings.add(entry.getKey(), entry.getValue());
					}
					result.setDisplaySettings(displaySettings);

					//--------------------------------------
					// Override Original Display Settings
					displaySettings.addProp("as", "chart");
					displaySettings.addProp("menu", false);
					for(const assignment of this.chartSettingsParts) {

						const propertyName = assignment.getLeftSideAsString(record);

						const valuePart = assignment.getRightSide().determineValue(record);
						if(valuePart.isString()) {
							let value = valuePart.asString();
							value = CFW.Security.sanitizeHTML(value);
							displaySettings.addProp(propertyName, value);
						}else {
							valuePart.addToJsonObject(propertyName, displaySettings);
						}
					}

					//--------------------------------------
					// Add the data
					const data = record.get(fieldname);
					if(data.isJsonArray()) {
						result.setRecords(data.asArray());
					}else if(data.isJsonObject()) {
						const array = new JsonArray();
						array.add(data.asObject());
						result.setRecords(array);
					}else {
						const array = new JsonArray();
						const object = new JsonObject();
						object.add("value", data);
						array.add(object);
						result.setRecords(array);
					}

					specialObject.add("queryResults", result.toJson());

					//-------------------------------------
					// Add format here as well, for fields that
					// did not get it in initializeAction()
					if(!this.formattedFields.has(fieldname)) {
						this.formattedFields.add(fieldname);
						CFWQueryCommandFormatField.addSpecialFormatterAsLast(this.getQueryContext(), fieldname);
					}

					//-------------------------------------
					// Replace Value
					record.add(fieldname, specialObject);

				}

			this.outQueue.add(record);

		}

		this.setDoneIfPreviousDone();

	}
}
