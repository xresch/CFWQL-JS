/**************************************************************************************************************
 * The command unbox: converts the objects and arrays inside of fields into columns and records.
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
import { QueryPartFunction } from "../parse/QueryPartFunction.js";
import { QueryPartJsonMemberAccess } from "../parse/QueryPartJsonMemberAccess.js";
import { QueryPartValue } from "../parse/QueryPartValue.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWLog } from "../runtime/cfw/CFWLog.js";
import { ArrayList, TreeSet } from "../runtime/java/JavaCollections.js";

export class CFWQueryCommandUnbox extends CFWQueryCommand {

	static COMMAND_NAME = "unbox";

	static logger = CFWLog.getLogger(CFWQueryCommandUnbox.name);

	unboxFields = null;

	firstExecution = true;
	doReplaceOriginal = false;
	parts = null;
	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	constructor(parent) {
		super(parent);
	}

	/***********************************************************************************************
	 * Return the command name and aliases.
	 * The first entry in the array will be used as the main name, under which the documentation can
	 * be found in the manual. All other will be used as aliases.
	 ***********************************************************************************************/
	uniqueNameAndAliases() {
		return [CFWQueryCommandUnbox.COMMAND_NAME];
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	getTags() {
		const tags = new TreeSet();
		tags.add(_CFWQueryCommon.TAG_ARRAYS);
		tags.add(_CFWQueryCommon.TAG_OBJECTS);
		return tags;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionShort() {
		return "Replaces records by unboxing one or more of their fields. Uses the value of the fields as new records.";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntax() {
		return CFWQueryCommandUnbox.COMMAND_NAME+" <fieldnameOrPath> [, <fieldnameOrPath> ...] [replace=<boolean>]";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionSyntaxDetailsHTML() {
		return "<p><b>fieldnameOrPath:&nbsp;</b> Fieldnames or JSON paths that should be used as replacement.</p>"
		 	  +"<p><b>replace:&nbsp;</b> Toogle if the original fields should be replaced.(Default: false)</p>";
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".commands", "command_"+CFWQueryCommandUnbox.COMMAND_NAME+".html");
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	setAndValidateQueryParts(parser, parts) {

		this.parts = parts;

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

		const queryContext = this.parent.getContext();
		this.unboxFields = new QueryPartArray(queryContext);

		//------------------------------------------
		// Get Fieldnames
		for(const part of this.parts) {

			if(part instanceof QueryPartAssignment) {

				const parameter = part;
				const paramName = parameter.getLeftSide().determineValue(null).getAsString();
				if(paramName != null && (paramName === "replace")) {
					const paramValue = parameter.getRightSide().determineValue(null);
					if(paramValue.isBoolOrBoolString()) {
						this.doReplaceOriginal = paramValue.getAsBoolean();
					}
				}

			}else if(part instanceof QueryPartArray) {

				for(const element of (part).getAsParts()) {

					if(element instanceof QueryPartValue
					|| element instanceof QueryPartJsonMemberAccess) {
						this.unboxFields.add(element);
					}else { /* ignore */ }

				}

			}else if(part instanceof QueryPartValue
				  || part instanceof QueryPartJsonMemberAccess) {
				this.unboxFields.add(part);
			}else if(part instanceof QueryPartFunction) {
				this.unboxFields.add(part.determineValue(null));

			}else {
				/* ignore */
			}
		}

	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	execute(context) {

		//------------------------------------
		// Clear fields if do replace
		if(this.firstExecution
		&& this.doReplaceOriginal) {
			this.firstExecution = false;
			this.fieldnameClearAll();
		}

		//------------------------------------
		// Iterate Data
		while(this.keepPolling()) {

			const newRecordsArray = new ArrayList();

			//------------------------------------
			// Get Original Record
			const originalRecord = this.inQueue.poll();
			if(!this.doReplaceOriginal) {
				newRecordsArray.add(originalRecord);
			}else {
				newRecordsArray.add(new EnhancedJsonObject());
			}

			//------------------------------------
			// Unbox into New Record

			// if array >> add new records
			// if other add value by name

			for(const part of this.unboxFields.getAsParts()) {

				//------------------------------------
				// Handle Single Fieldname
				if(part instanceof QueryPartValue) {
					const fieldname = (part).getAsString();
					const newRecordValue = originalRecord.get(fieldname);
					this.addJsonElementToRecords(fieldname, newRecordValue, newRecordsArray);

				//------------------------------------
				// Handle JSON Member Access
				}else if(part instanceof QueryPartJsonMemberAccess) {
					const access = part;
					const newRecordValue = access.determineValue(originalRecord);

					let fieldname = access.determineValue(null).getAsString();
					fieldname = fieldname.substring(fieldname.lastIndexOf(".")+1);
					this.addJsonElementToRecords(fieldname, newRecordValue.getAsJsonElement(), newRecordsArray);
				}else {
					/*ignore*/
				}
			}

			//------------------------------------
			// Write New Records
			let isFirst = true;
			for(const record of newRecordsArray) {
				if(isFirst) {
					this.fieldnameAddAll(record);
					isFirst = false;
				}
				this.outQueue.add(record);
			}
		}


		this.setDoneIfPreviousDone();
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	addJsonElementToRecords(fieldname, newRecordValue, recordsArray) {

		if(newRecordValue == null) {
			return;
		}

		if(newRecordValue.isJsonObject()) {

			for(const existingRecord of recordsArray) {
				existingRecord.addAll(newRecordValue.getAsJsonObject());
			}

		}else if(newRecordValue.isJsonArray()) {

			const recordsCreatedForArray = new ArrayList();

			for(const existingRecord of recordsArray) {

				for(const entry of newRecordValue.getAsJsonArray()) {

					const recordForEntry = new EnhancedJsonObject();
					recordForEntry.addAll(existingRecord);
					recordsCreatedForArray.add(recordForEntry);

					recordForEntry.add(fieldname, entry);

				}
			}
			recordsArray.clear();
			recordsArray.addAll(recordsCreatedForArray);
		}else {

			for(const existingRecord of recordsArray) {
				existingRecord.add(fieldname, newRecordValue);
			}

		}

	}


}
