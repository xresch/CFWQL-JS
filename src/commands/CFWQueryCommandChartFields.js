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
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { JsonArray, JsonObject } from "../runtime/gson/Gson.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaRegex } from "../runtime/java/JavaRegex.js";

export class CFWQueryCommandChartFields extends CFWQueryCommand {

	static COMMAND_NAME = "chartfields";

	static logger = CFWLog.getLogger(CFWQueryCommandChartFields.name);

	chartSettingsParts = new ArrayList();
	fieldsPart = null;
	heightPart = null;
	widthPart = null;

	/** fields which already got the format in execute() */
	formattedFields = new Set();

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
		return [CFWQueryCommandChartFields.COMMAND_NAME, "formatchart"];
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
		return "Formats the specified fields as charts with the defined chart settings.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandChartFields.COMMAND_NAME+" fields=<fields> height=<height> width=<width> "+CFWQueryCommandChart.DESCIRPTION_SYNTAX;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return JavaRegex.replaceAll(CFWQueryCommandChart.DESCRIPTION_SYNTAX_DETAILS, "<!-- placeholder -->", ` 	<p><b>fields:&nbsp;</b>Array of the fieldnames these display settings should be applied too.</p>
	<p><b>height:&nbsp;</b>(Optional) CSS height attribute to control the size of the display.</p>
	<p><b>width:&nbsp;</b>(Optional) CSS width attribute to control the size of the display.</p>
`)
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandChartFields.COMMAND_NAME+".html");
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
				parser.throwParseException(CFWQueryCommandChartFields.COMMAND_NAME+": Only parameters(key=value) are allowed.", currentPart);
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

				let height = "100%";
				if(this.heightPart != null) {
					height = this.heightPart.determineValue(record).getAsString();
				}
				let width = "150px";
				if(this.widthPart != null) {
					width = this.widthPart.determineValue(record).getAsString();
					if(width.endsWith("%")) {
						this.getQueryContext().addMessageWarning(CFWQueryCommandChartFields.COMMAND_NAME+": percentage values for parameter 'width' are not supported. Using 150px as default.");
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

					specialObject.addProperty("format", "display");
					specialObject.addProperty("height", height);
					specialObject.addProperty("width", width);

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
					displaySettings.addProperty("as", "chart");
					displaySettings.addProperty("menu", false);
					for(const assignment of this.chartSettingsParts) {

						const propertyName = assignment.getLeftSideAsString(record);

						const valuePart = assignment.getRightSide().determineValue(record);
						if(valuePart.isString()) {
							let value = valuePart.getAsString();
							value = CFW.Security.sanitizeHTML(value);
							displaySettings.addProperty(propertyName, value);
						}else {
							valuePart.addToJsonObject(propertyName, displaySettings);
						}
					}

					//--------------------------------------
					// Add the data
					const data = record.get(fieldname);
					if(data.isJsonArray()) {
						result.setRecords(data.getAsJsonArray());
					}else if(data.isJsonObject()) {
						const array = new JsonArray();
						array.add(data.getAsJsonObject());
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
