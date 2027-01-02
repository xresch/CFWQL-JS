/**************************************************************************************************************
 * The command record: creates one or more records, and adds them after the existing ones.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQueryCommand } from "../core/CFWQueryCommand.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { _CFWQueryCommon } from "../core/_CFWQueryCommon.js";
import { QueryPartArray } from "../parse/QueryPartArray.js";
import { QueryPartAssignment } from "../parse/QueryPartAssignment.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { ArrayList, LinkedHashSet, TreeSet } from "../runtime/java/JavaCollections.js";
import { JavaUtils } from "../runtime/java/JavaUtils.js";

export class CFWQueryCommandRecord extends CFWQueryCommand {

	static COMMAND_NAME = "record";

	recordArray = new ArrayList();

	fieldnamesSet = null;
	names = true;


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
		return [CFWQueryCommandRecord.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_GENERAL);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Creates one or more records and adds them to the end of the queue.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandRecord.COMMAND_NAME+" names=<firstIsNames> [<value>, <value>, <value>, ...] ...";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>firstIsNames:&nbsp;</b>If true, the first array will contain the field names. If false, uses the detected fieldnames.(Default: true)</p>"
			  +"<p><b>value:&nbsp;</b>The values .</p>"
				;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {

		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandRecord.COMMAND_NAME+".html");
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
				const records = (currentPart).getAsParts();
				if(records.size() > 0) {
					this.recordArray.add(records);
				}

			}else if(currentPart instanceof QueryPartAssignment) {

				const assignment = currentPart;
				const propertyName = assignment.getLeftSideAsString(null);
				const valuePart = assignment.getRightSide().determineValue(null);

				if(propertyName != null && JavaUtils.equalsIgnoreCase(propertyName.trim(), "names")) {
					if(valuePart.isBoolOrBoolString()) {
						this.names = valuePart.getAsBoolean();
					}
				}else {
					parser.throwParseException(CFWQueryCommandRecord.COMMAND_NAME+": Paramter '"+propertyName+"' not supported.", currentPart);
				}
			}else  {
				parser.throwParseException(CFWQueryCommandRecord.COMMAND_NAME+": Only names=<true/false> array expressions allowed.", currentPart);
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {

		//--------------------------------
		// 5 Color Templates
//		AutocompleteList list = new AutocompleteList();
//		list.title("5 Colors");
//		result.addList(list);
//
//		list.addItem(
//			helper.createAutocompleteItem("",
//				  "	[(VALUE == null), \"cfw-gray\"] \r\n"
//				+ "	[(VALUE < 20), \"cfw-green\"] \r\n"
//				+ "	[(VALUE < 40), \"cfw-limegreen\"]  \r\n"
//				+ "	[(VALUE < 60), \"cfw-yellow\"] \r\n"
//				+ "	[(VALUE < 80), \"cfw-orange\"] \r\n"
//				+ "	[true, \"cfw-red\"] \r\n"
//				, "Low to High"
//				, "Low values are good, high values are bad."
//				)
//		);
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	initializeAction() {

		if(this.names === true && this.recordArray.size() > 0) {
			const firstRecord = this.recordArray.get(0);
			this.recordArray.removeAt(0);
			this.fieldnamesSet = new LinkedHashSet();

			for(const namePart of firstRecord) {
				let value = namePart.determineValue(null).getAsString();
				if(value == null) { value = "null"; }
				this.fieldnamesSet.add(value);
			}
		}
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//boolean printed = false;
		while(this.keepPolling()) {
			this.outQueue.add(this.inQueue.poll());
		}

		if(this.isPreviousDone()) {

			if(this.fieldnamesSet == null) {
				this.fieldnamesSet = this.getQueryContext().getFinalFieldnames();
			}

			const fieldnamesArray = new ArrayList();
			fieldnamesArray.addAll(this.fieldnamesSet);

			for(const record of this.recordArray) {

				const newRecord = new EnhancedJsonObject();

				for(let i = 0; i < record.size(); i++) {

					const valuePart = record.get(i).determineValue(null);
					const fieldname = (i < fieldnamesArray.size()) ? fieldnamesArray.get(i) : "AddedField-"+i;
					newRecord.add(fieldname, valuePart.getAsJsonElement());

				}

				this.fieldnameAddAll(newRecord);
				this.outQueue.add(newRecord);

			}

			this.setDone();
		}


	}

}
