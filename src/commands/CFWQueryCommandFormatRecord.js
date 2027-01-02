/**************************************************************************************************************
 * The command formatrecord: sets the colors of records, based on conditions.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { AutocompleteList } from "../core/autocomplete/AutocompleteList.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandFormatRecord extends CFWQueryCommand {

	static COMMAND_NAME = "formatrecord";
	static FIELDNAME_TEXT_STYLE = "_textcolor";
	static FIELDNAME_BG_STYLE = "_bgcolor";

	conditions = new ArrayList();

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
		return [CFWQueryCommandFormatRecord.COMMAND_NAME, "recordformat"];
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
		return "Formats the record based on field values.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandFormatRecord.COMMAND_NAME+" [<condition>, <bgcolor>, <textcolor>] ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>condition:&nbsp;</b>The condition to be true for the record to be colored.</p>"
			  +"<p><b>bgcolor:&nbsp;</b>The color to apply for the background.</p>"
			  +"<p><b>textcolor:&nbsp;</b>The color to apply for the text.(Optional, default is white)</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandFormatRecord.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		//------------------------------------------
		// Get Parameters
		for(let i = 0; i < parts.size(); i++) {

			const currentPart = parts.get(i);

			if(currentPart instanceof QueryPartArray) {
				const conditionDefinition = (currentPart).getAsParts();
				if(conditionDefinition.size() > 0) {
					this.conditions.add(conditionDefinition);
				}

			}else {
				parser.throwParseException(CFWQueryCommandFormatRecord.COMMAND_NAME+": Only array expression allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {

		//--------------------------------
		// 5 Color Templates
		let list = new AutocompleteList();
		list.title("5 Colors");
		result.addList(list);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 20), \"cfw-green\"] \r\n"
				+ "	[(VALUE < 40), \"cfw-limegreen\"]  \r\n"
				+ "	[(VALUE < 60), \"cfw-yellow\"] \r\n"
				+ "	[(VALUE < 80), \"cfw-orange\"] \r\n"
				+ "	[true, \"cfw-red\"] \r\n"
				, "Low to High"
				, "Low values are good, high values are bad."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 20), \"cfw-red\"] \r\n"
				+ "	[(VALUE < 40), \"cfw-orange\"]  \r\n"
				+ "	[(VALUE < 60), \"cfw-yellow\"] \r\n"
				+ "	[(VALUE < 80), \"cfw-limegreen\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, " Low to High - Reverse Colors"
				, "Low values are bad, high values are good."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE >= 80), \"cfw-red\"] \r\n"
				+ "	[(VALUE >= 60), \"cfw-orange\"]  \r\n"
				+ "	[(VALUE >= 40), \"cfw-yellow\"] \r\n"
				+ "	[(VALUE >= 20), \"cfw-limegreen\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, "High to Low"
				, "High values are bad, low values are good."
				)
		);

		list.addItem(
				helper.createAutocompleteItem("",
					  "	[(VALUE == null), \"cfw-gray\"] \r\n"
					+ "	[(VALUE >= 80), \"cfw-green\"] \r\n"
					+ "	[(VALUE >= 60), \"cfw-limegreen\"]  \r\n"
					+ "	[(VALUE >= 40), \"cfw-yellow\"] \r\n"
					+ "	[(VALUE >= 20), \"cfw-orange\"] \r\n"
					+ "	[true, \"cfw-red\"] \r\n"
					, "High to Low - Reverse Colors"
					, "High values are good, low values are bad."
					)
			);

		//--------------------------------
		// 3 Color Templates
		list = new AutocompleteList();
		list.title("3 Colors");
		result.addList(list);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 33), \"cfw-green\"] \r\n"
				+ "	[(VALUE < 66), \"cfw-yellow\"] \r\n"
				+ "	[true, \"cfw-red\"] \r\n"
				, "Low to High"
				, "Low values are good, high values are bad."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 33), \"cfw-red\"] \r\n"
				+ "	[(VALUE < 66), \"cfw-yellow\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, " Low to High - Reverse Colors"
				, "Low values are bad, high values are good."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE >= 66), \"cfw-red\"] \r\n"
				+ "	[(VALUE >= 33), \"cfw-yellow\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, "High to Low"
				, "High values are bad, low values are good."
				)
		);

		list.addItem(
				helper.createAutocompleteItem("",
					  "	[(VALUE == null), \"cfw-gray\"] \r\n"
					+ "	[(VALUE >= 66), \"cfw-green\"] \r\n"
					+ "	[(VALUE >= 33), \"cfw-yellow\"] \r\n"
					+ "	[true, \"cfw-red\"] \r\n"
					, "High to Low - Reverse Colors"
					, "High values are good, low values are bad."
					)
			);

		//--------------------------------
		// 2 Color Templates
		list = new AutocompleteList();
		list.title("2 Colors");
		result.addList(list);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 50), \"cfw-green\"] \r\n"
				+ "	[true, \"cfw-red\"] \r\n"
				, "Low to High"
				, "Low values are good, high values are bad."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE < 50), \"cfw-red\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, " Low to High - Reverse Colors"
				, "Low values are bad, high values are good."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE >= 50), \"cfw-red\"] \r\n"
				+ "	[true, \"cfw-green\"] \r\n"
				, "High to Low"
				, "High values are bad, low values are good."
				)
		);

		list.addItem(
			helper.createAutocompleteItem("",
				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
				+ "	[(VALUE >= 50), \"cfw-green\"] \r\n"
				+ "	[true, \"cfw-red\"] \r\n"
				, "High to Low - Reverse Colors"
				, "High values are good, low values are bad."
				)
		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		//--------------------------------------
		// Do this here to make the command removable for command 'mimic'
		const displaySettings = this.getParent().getContext().getDisplaySettings();
		displaySettings.addProperty("bgstylefield", CFWQueryCommandFormatRecord.FIELDNAME_BG_STYLE);
		displaySettings.addProperty("textstylefield", CFWQueryCommandFormatRecord.FIELDNAME_TEXT_STYLE);

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			const record = this.inQueue.poll();

			if(this.conditions == null || this.conditions.size() === 0) {
				this.outQueue.add(record);
			}else {

				for(const conditionDefinition of this.conditions) {

					const condition = conditionDefinition.get(0);
					const evalResult = condition.determineValue(record);

					if(evalResult.isBoolOrBoolString()) {

						if(evalResult.getAsBoolean()) {

							//-------------------------------
							// Get BG Color
							let bgcolor = "";
							if(conditionDefinition.size() > 1) {
								bgcolor = conditionDefinition.get(1).determineValue(record).getAsString();
							}
							//-------------------------------
							// Get Text Color
							let textcolor = "white";
							if(conditionDefinition.size() > 2) {
								textcolor = conditionDefinition.get(2).determineValue(record).getAsString();
							}

							record.addProperty(CFWQueryCommandFormatRecord.FIELDNAME_BG_STYLE, bgcolor);
							record.addProperty(CFWQueryCommandFormatRecord.FIELDNAME_TEXT_STYLE, textcolor);
							break;
						}
					}
				}

				this.outQueue.add(record);
			}

		}

		this.setDoneIfPreviousDone();

	}

}
