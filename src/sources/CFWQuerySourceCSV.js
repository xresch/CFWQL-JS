/**************************************************************************************************************
 * The source csv: reads the records from a text with CSV data.
 *
 * @ai-provider Anthropic
 * @ai-model Claude Opus 5.6
 * @author Reto Scheiwiller, (c) Copyright 2027
 *
 * @license MIT-License
 **************************************************************************************************************/
import { CFWQuerySource } from "../core/CFWQuerySource.js";
import { EnhancedJsonObject } from "../core/EnhancedJsonObject.js";
import { FeatureQuery } from "../core/FeatureQuery.js";
import { CFW } from "../runtime/cfw/CFW.js";
import { CFWField, CFWObject, FormFieldType, NotNullOrEmptyValidator } from "../runtime/cfw/CFWObject.js";
import { Strings } from "../runtime/java/JavaUtils.js";

export class CFWQuerySourceCSV extends CFWQuerySource {

	static SOURCE_NAME = "csv";

	static FIELDNAME_DATA = "data";
	static FIELDNAME_SEPARATOR = "separator";
	static FIELDNAME_COUNT = "count";
	static FIELDNAME_EMPTY = "empty";

	/******************************************************************
	 *
	 ******************************************************************/
	constructor(parent) {
		super(parent);
	}


	/******************************************************************
	 *
	 ******************************************************************/
	uniqueName() {
		return "csv";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionShort() {
		return "Takes a csv input and reads it as a table.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionTime() {
		return "Not applicable.";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	descriptionHTML() {
		return CFW.Files.readPackageResource(FeatureQuery.PACKAGE_MANUAL+".sources", "source_"+CFWQuerySourceCSV.SOURCE_NAME+".html");
	}
	/******************************************************************
	 *
	 ******************************************************************/
	descriptionRequiredPermission() {
		return "None";
	}

	/******************************************************************
	 *
	 ******************************************************************/
	hasPermission(user) {
		return true;
	}

	/***********************************************************************************************
	 *
	 ***********************************************************************************************/
	autocomplete(result, helper) {
		// do nothing
	}

	/******************************************************************
	 *
	 ******************************************************************/
	getParameters() {
		return new CFWObject()
				.addField(
					CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceCSV.FIELDNAME_DATA)
						.setDescription("The text that should be splitted into records.")
						.addValidator(new NotNullOrEmptyValidator())
						.disableSanitization()
				)
				.addField(
						CFWField.newString(FormFieldType.TEXTAREA, CFWQuerySourceCSV.FIELDNAME_SEPARATOR)
							.setDescription("The separator used for splitting the text, uses regular expressions. (Default: ',')")
							.setValue(",")
							.disableSanitization()
					)
			;
	}

	/******************************************************************
	 *
	 ******************************************************************/
	parametersPermissionCheck(parameters) {
		//do nothing
	}


	/******************************************************************
	 *
	 ******************************************************************/
	execute(parameters, outQueue, earliestMillis, latestMillis, limit) {

		const data = parameters.getField(CFWQuerySourceCSV.FIELDNAME_DATA).getValue();
		let separator = parameters.getField(CFWQuerySourceCSV.FIELDNAME_SEPARATOR).getValue();

		//-------------------------------
		// Handle Text Empty
		if(Strings.isNullOrEmpty(data)) {
			return;
		}

		//-------------------------------
		// Handle Separator Empty
		if(Strings.isNullOrEmpty(separator)) {
			separator=",";
		}

		//-------------------------------
		// Handle Text & Separator

		const csvArray = CFW.CSV.toJsonArray(data, separator, false, false);

		for(const element of csvArray) {
			const object = new EnhancedJsonObject(element.getAsJsonObject());
			outQueue.add(object);
		}

	}

}
